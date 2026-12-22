import mongoose from 'mongoose';

const offerSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  subtitle: { type: String, default: '', trim: true, maxlength: 240 },
  code: { type: String, default: '', trim: true, uppercase: true, maxlength: 40 },
  discountText: { type: String, required: true, trim: true, maxlength: 60 },
  badgeText: { type: String, default: 'LIMITED OFFER', trim: true, maxlength: 40 },
  link: { type: String, default: '/shop', trim: true, maxlength: 300 },
  image: { type: String, default: '', trim: true, maxlength: 500 },
  accentColor: { type: String, default: '#7CB342', trim: true, maxlength: 20 },
  validUntil: { type: Date },
  isActive: { type: Boolean, default: true },
  priority: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model('Offer', offerSchema);
