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
const express_1 = __importDefault(require("express"));
const mongoose_1 = __importDefault(require("mongoose"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
const auth_1 = __importDefault(require("./routes/auth"));
const api_1 = __importDefault(require("./routes/api"));
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5000;
// Middleware
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads')));
// Routes
app.use('/api/auth', auth_1.default);
app.use('/api', api_1.default);
// Database Connection
const connectDB = () => __awaiter(void 0, void 0, void 0, function* () {
    let uri = process.env.MONGO_URI;
    if (!uri) {
        try {
            console.log('No MONGO_URI provided. Falling back to in-memory MongoDB...');
            const { MongoMemoryServer } = require('mongodb-memory-server');
            const mongoServer = yield MongoMemoryServer.create();
            uri = mongoServer.getUri();
            console.log('In-memory MongoDB started successfully.');
        }
        catch (err) {
            console.warn('Failed to start in-memory MongoDB. Falling back to local default.');
            uri = 'mongodb://localhost:27017/pdf-to-audio';
        }
    }
    mongoose_1.default.connect(uri)
        .then(() => {
        console.log('Connected to MongoDB');
        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    })
        .catch((err) => {
        console.error('MongoDB connection error:', err);
    });
});
connectDB();
