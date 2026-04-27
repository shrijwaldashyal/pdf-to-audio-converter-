import mongoose from 'mongoose';

const FileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  pdfName: { type: String, required: true },
  audioUrl: { type: String, required: true },
  language: { type: String, required: true },
  voice: { type: String, required: true }, // 'MALE' or 'FEMALE'
  textPreview: { type: String },
}, { timestamps: true });

export default mongoose.model('File', FileSchema);
