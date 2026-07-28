const Item = require('../models/Item');
const { generateAITags, findAndNotifyMatches } = require('../utils/aiMatcher');
const { uploadToCloudinary, deleteFromCloudinary } = require('../middlewares/uploadMiddleware');

// @desc    Get all items (filters: type, category, status, search, location)
// @route   GET /api/items
// @access  Public
const getItems = async (req, res, next) => {
  try {
    const { type, category, status, search, location, page = 1, limit = 12 } = req.query;

    const query = { status: status || { $ne: 'deleted' } };

    if (type) query.type = type;
    if (category) query.category = category;
    if (location) query.location = new RegExp(location, 'i');

    if (search) {
      query.$or = [
        { title: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') },
        { aiTags: { $in: [search.toLowerCase()] } }
      ];
    }

    const skipIndex = (page - 1) * limit;

    const items = await Item.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip(skipIndex)
      .populate('reporter', 'name email');

    const total = await Item.countDocuments(query);

    res.json({
      items,
      page: Number(page),
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single item details
// @route   GET /api/items/:id
// @access  Public
const getItemById = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).populate('reporter', 'name email phoneNumber collegeId');
    if (!item || item.status === 'deleted') {
      res.status(404);
      throw new Error('Item not found');
    }
    res.json(item);
  } catch (error) {
    next(error);
  }
};

// @desc    Create new lost or found item
// @route   POST /api/items
// @access  Private
const createItem = async (req, res, next) => {
  try {
    const { title, description, type, category, location, dateLostOrFound } = req.body;

    let imageUrl = '';
    let imagePublicId = '';

    if (req.file) {
      const cloudinaryResult = await uploadToCloudinary(req.file.buffer, 'lost-and-found-items');
      imageUrl = cloudinaryResult.secure_url;
      imagePublicId = cloudinaryResult.public_id;
    }

    // AI tags generation based on title and description
    const aiTags = generateAITags(title, description);

    const item = await Item.create({
      title,
      description,
      type,
      category,
      location,
      dateLostOrFound,
      imageUrl,
      imagePublicId,
      reporter: req.user._id,
      aiTags
    });

    // Run AI match checker in the background asynchronously
    findAndNotifyMatches(item);

    res.status(201).json(item);
  } catch (error) {
    next(error);
  }
};

// @desc    Update item
// @route   PUT /api/items/:id
// @access  Private
const updateItem = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      res.status(404);
      throw new Error('Item not found');
    }

    // Only creator or admin can update
    if (item.reporter.toString() !== req.user._id.toString() && req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      res.status(403);
      throw new Error('Not authorized to update this item');
    }

    const { title, description, category, location, dateLostOrFound, status } = req.body;

    item.title = title || item.title;
    item.description = description || item.description;
    item.category = category || item.category;
    item.location = location || item.location;
    item.dateLostOrFound = dateLostOrFound || item.dateLostOrFound;
    item.status = status || item.status;
    item.updatedAt = Date.now();

    // Re-generate tags if text changed
    if (title || description) {
      item.aiTags = generateAITags(item.title, item.description);
    }

    // Handle image replace
    if (req.file) {
      // Delete old image
      if (item.imagePublicId) {
        await deleteFromCloudinary(item.imagePublicId);
      }
      const cloudinaryResult = await uploadToCloudinary(req.file.buffer, 'lost-and-found-items');
      item.imageUrl = cloudinaryResult.secure_url;
      item.imagePublicId = cloudinaryResult.public_id;
    }

    const updatedItem = await item.save();
    res.json(updatedItem);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete item (Soft Delete)
// @route   DELETE /api/items/:id
// @access  Private
const deleteItem = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);

    if (!item) {
      res.status(404);
      throw new Error('Item not found');
    }

    // Only creator or admin can delete
    if (item.reporter.toString() !== req.user._id.toString() && req.user.role !== 'admin' && req.user.role !== 'super-admin') {
      res.status(403);
      throw new Error('Not authorized to delete this item');
    }

    item.status = 'deleted';
    await item.save();

    res.json({ message: 'Item removed successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's reported items
// @route   GET /api/items/my-posts
// @access  Private
const getMyItems = async (req, res, next) => {
  try {
    const items = await Item.find({ reporter: req.user._id, status: { $ne: 'deleted' } }).sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    next(error);
  }
};

module.exports = { getItems, getItemById, createItem, updateItem, deleteItem, getMyItems };
