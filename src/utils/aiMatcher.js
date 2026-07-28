const Notification = require('../models/Notification');
const Item = require('../models/Item');

// Dictionary of keywords to generate tags
const KEYWORD_DICTIONARY = {
  phone: ['phone', 'iphone', 'samsung', 'mobile', 'device', 'android', 'cellphone'],
  keys: ['key', 'keys', 'keychain', 'fob'],
  wallet: ['wallet', 'purse', 'billfold', 'cardholder'],
  watch: ['watch', 'smartwatch', 'apple watch', 'clock'],
  laptop: ['laptop', 'macbook', 'computer', 'notebook', 'dell', 'hp'],
  card: ['card', 'id card', 'credit card', 'debit card', 'license'],
  clothing: ['jacket', 'hoodie', 'shirt', 'cap', 'hat', 'sweater', 'shoe', 'shoes'],
  bag: ['bag', 'backpack', 'purse', 'handbag', 'duffel']
};

/**
 * Generate mock AI tags based on text description/title
 */
const generateAITags = (title = '', description = '') => {
  const content = `${title} ${description}`.toLowerCase();
  const tags = new Set();

  for (const [tag, keywords] of Object.entries(KEYWORD_DICTIONARY)) {
    for (const keyword of keywords) {
      if (content.includes(keyword)) {
        tags.add(tag);
        break; // Add tag once per category
      }
    }
  }

  // Add colors if detected
  const colors = ['red', 'blue', 'green', 'black', 'white', 'grey', 'gray', 'silver', 'gold', 'yellow', 'brown'];
  for (const color of colors) {
    if (content.includes(color)) {
      tags.add(color);
    }
  }

  // Add categories if detected
  const categories = ['electronics', 'documents', 'accessories', 'books', 'stationery'];
  for (const category of categories) {
    if (content.includes(category)) {
      tags.add(category);
    }
  }

  return Array.from(tags);
};

/**
 * Perform matching algorithm when a new item is created.
 * It will search the database for active items of the opposite type (lost <-> found)
 * sharing at least one common tag, and create a notification.
 */
const findAndNotifyMatches = async (newItem) => {
  try {
    if (!newItem.aiTags || newItem.aiTags.length === 0) return;

    // Opposite type: lost vs found
    const targetType = newItem.type === 'lost' ? 'found' : 'lost';

    // Find active items of targetType that share any tags
    const potentialMatches = await Item.find({
      type: targetType,
      status: 'active',
      _id: { $ne: newItem._id },
      aiTags: { $in: newItem.aiTags }
    }).populate('reporter', 'name email');

    for (const match of potentialMatches) {
      // Calculate overlap score
      const overlap = match.aiTags.filter(tag => newItem.aiTags.includes(tag));
      const score = Math.round((overlap.length / Math.max(newItem.aiTags.length, match.aiTags.length)) * 100);

      // We only notify if they share enough (e.g. score >= 20%)
      if (score >= 20) {
        // Send notification to both users
        // 1. Notify the new item reporter
        await Notification.create({
          recipient: newItem.reporter,
          title: 'Potential Match Found by AI!',
          message: `We found a potential match: "${match.title}" (similarity score: ${score}%). Contact the reporter or view item details.`,
          type: 'ai_match',
          relatedItem: match._id
        });

        // 2. Notify the matching item reporter
        await Notification.create({
          recipient: match.reporter,
          title: 'Potential Match Found by AI!',
          message: `A new ${newItem.type} item was reported: "${newItem.title}" which matches your posted item (similarity score: ${score}%).`,
          type: 'ai_match',
          relatedItem: newItem._id
        });
      }
    }
  } catch (error) {
    console.error('AI Matcher Error:', error.message);
  }
};

module.exports = { generateAITags, findAndNotifyMatches };
