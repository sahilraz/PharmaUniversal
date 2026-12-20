import mongoose from 'mongoose';

const blogSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  slug: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 220 },
  excerpt: { type: String, default: '', trim: true, maxlength: 500 },
  content: { type: String, default: '' },
  image: { type: String, default: '', trim: true, maxlength: 500 },
  author: { type: String, default: 'Editorial Team', trim: true, maxlength: 100 },
  category: { type: String, default: 'Health', trim: true, maxlength: 60 },
  tags: { type: [String], default: [] },
  isPublished: { type: Boolean, default: true },
  publishedAt: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model('Blog', blogSchema);
