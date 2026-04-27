"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const pdfParse = require('pdf-parse');
const axios_1 = __importDefault(require("axios"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const auth_1 = require("../middleware/auth");
const fileStore_1 = require("../store/fileStore");
const langCodeMap = {
    'English': 'en',
    'Hindi': 'hi',
    'Kannada': 'kn'
};
const execAsync = (0, util_1.promisify)(child_process_1.exec);
const uploadsDir = path_1.default.join(__dirname, '../../uploads');
if (!fs_1.default.existsSync(uploadsDir))
    fs_1.default.mkdirSync(uploadsDir, { recursive: true });
const router = (0, express_1.Router)();
// Setup multer for local file storage
const storage = multer_1.default.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path_1.default.join(__dirname, '../../uploads');
        if (!fs_1.default.existsSync(uploadDir)) {
            fs_1.default.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${file.originalname}`);
    }
});
const upload = (0, multer_1.default)({ storage });
router.post('/upload', auth_1.authenticateToken, upload.single('pdf'), (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        const dataBuffer = fs_1.default.readFileSync(req.file.path);
        const data = yield pdfParse(dataBuffer);
        const extractedText = data.text;
        console.log(`Extracted text from PDF: ${extractedText.length} characters`);
        // Save minimal preview
        const preview = extractedText.substring(0, 500);
        res.json({
            message: 'PDF uploaded and parsed successfully',
            textPreview: preview,
            fullText: extractedText,
            fileName: req.file.filename,
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to parse PDF' });
    }
}));
router.post('/convert', auth_1.authenticateToken, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { text, fileName, language, voice } = req.body;
        if (!text || !fileName || !language) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }
        const langCode = langCodeMap[language] || 'en';
        const audioFileName = `audio-${Date.now()}.mp3`;
        const audioPath = path_1.default.join(uploadsDir, audioFileName);
        try {
            console.log(`Generating audio for ${language} (${langCode}) using Google Translate TTS...`);
            // Limit text length for TTS (Google TTS works best with chunks)
            const textChunk = text.substring(0, 200);
            // Use Google Translate TTS API - works for all languages
            const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&q=${encodeURIComponent(textChunk)}&tl=${langCode}`;
            const response = yield axios_1.default.get(ttsUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
                },
                responseType: 'arraybuffer',
                timeout: 10000
            });
            // Save audio file
            fs_1.default.writeFileSync(audioPath, response.data);
            // Verify file was created and has content
            const stats = fs_1.default.statSync(audioPath);
            if (stats.size === 0) {
                throw new Error('Audio file is empty');
            }
            console.log(`Audio generated successfully for ${language}: ${stats.size} bytes`);
        }
        catch (ttsError) {
            console.error('TTS Error:', ttsError.message);
            return res.status(500).json({ error: `Failed to generate audio for ${language}. Please try again.` });
        }
        // Save to persistent JSON store
        const newFile = (0, fileStore_1.saveFile)({
            userId: ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId) || '',
            pdfName: fileName,
            audioUrl: `/uploads/${audioFileName}`,
            language,
            voice: voice || 'MALE',
            textPreview: text.substring(0, 100),
        });
        res.json({
            message: 'Audio converted successfully',
            audioUrl: newFile.audioUrl,
            file: newFile,
        });
    }
    catch (error) {
        console.error('Convert error:', error);
        res.status(500).json({ error: 'Failed to convert text to audio' });
    }
}));
router.get('/history', auth_1.authenticateToken, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const files = (0, fileStore_1.getFilesByUser)(((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId) || '');
        res.json(files);
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch history' });
    }
}));
router.delete('/file/:id', auth_1.authenticateToken, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const file = (0, fileStore_1.deleteFileById)(String(req.params.id), ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId) || '');
        if (!file)
            return res.status(404).json({ error: 'File not found' });
        res.json({ message: 'File deleted' });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to delete file' });
    }
}));
router.post('/summarize', auth_1.authenticateToken, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { text, language } = req.body;
        if (!text || !language) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }
        // Simple summary: take first 500 characters
        const cleanText = text.replace(/\s+/g, ' ').trim();
        let mockSummary = cleanText.substring(0, 500);
        if (cleanText.length > 500) {
            mockSummary += '...';
        }
        const disclaimer = `\n\n[Note: This is a simulated summary. To generate real AI summaries, connect a service like Google Gemini or OpenAI.]`;
        res.json({
            message: 'Summary generated successfully',
            summary: mockSummary + disclaimer,
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to summarize text' });
    }
}));
router.post('/translate', auth_1.authenticateToken, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { text, language } = req.body;
        if (!text || !language) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }
        const langCode = langCodeMap[language] || 'en';
        let translatedText = '';
        try {
            console.log(`Translating text to ${language} using Python...`);
            const tempIn = path_1.default.join(uploadsDir, `direct-in-${Date.now()}.txt`);
            const tempOut = path_1.default.join(uploadsDir, `direct-out-${Date.now()}.txt`);
            fs_1.default.writeFileSync(tempIn, text, 'utf-8');
            try {
                const scriptPath = path_1.default.join(__dirname, '../../translate_text.py');
                yield execAsync(`python "${scriptPath}" ${langCode} "${tempIn}" "${tempOut}"`);
                if (fs_1.default.existsSync(tempOut)) {
                    translatedText = fs_1.default.readFileSync(tempOut, 'utf-8');
                }
            }
            finally {
                if (fs_1.default.existsSync(tempIn))
                    fs_1.default.unlinkSync(tempIn);
                if (fs_1.default.existsSync(tempOut))
                    fs_1.default.unlinkSync(tempOut);
            }
            console.log('Translation completed via Python.');
        }
        catch (err) {
            console.error('Translation failed:', err.message);
            const errorMsg = err.stderr || err.message;
            return res.status(500).json({ error: `Translation failed: ${errorMsg}` });
        }
        res.json({
            message: 'Text translated successfully',
            translatedText,
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to translate text' });
    }
}));
// Stream audio file with proper headers to fix browser NotSupportedError
router.get('/audio/:filename', (req, res) => {
    const filename = String(req.params.filename);
    const audioPath = path_1.default.join(uploadsDir, filename);
    if (!fs_1.default.existsSync(audioPath)) {
        return res.status(404).json({ error: 'Audio file not found' });
    }
    const stat = fs_1.default.statSync(audioPath);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');
    const stream = fs_1.default.createReadStream(audioPath);
    stream.pipe(res);
});
exports.default = router;
