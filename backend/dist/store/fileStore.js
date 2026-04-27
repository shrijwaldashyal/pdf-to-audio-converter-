"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveFile = saveFile;
exports.getFilesByUser = getFilesByUser;
exports.deleteFileById = deleteFileById;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const DB_PATH = path_1.default.join(__dirname, '../../../data/files.json');
function ensureDB() {
    const dir = path_1.default.dirname(DB_PATH);
    if (!fs_1.default.existsSync(dir))
        fs_1.default.mkdirSync(dir, { recursive: true });
    if (!fs_1.default.existsSync(DB_PATH))
        fs_1.default.writeFileSync(DB_PATH, '[]', 'utf-8');
}
function readAll() {
    ensureDB();
    return JSON.parse(fs_1.default.readFileSync(DB_PATH, 'utf-8'));
}
function writeAll(records) {
    ensureDB();
    fs_1.default.writeFileSync(DB_PATH, JSON.stringify(records, null, 2), 'utf-8');
}
function saveFile(record) {
    const records = readAll();
    const newRecord = Object.assign(Object.assign({}, record), { _id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, createdAt: new Date().toISOString() });
    records.unshift(newRecord);
    writeAll(records);
    return newRecord;
}
function getFilesByUser(userId) {
    return readAll().filter(r => r.userId === userId);
}
function deleteFileById(id, userId) {
    const records = readAll();
    const idx = records.findIndex(r => r._id === id && r.userId === userId);
    if (idx === -1)
        return null;
    const [deleted] = records.splice(idx, 1);
    writeAll(records);
    return deleted;
}
