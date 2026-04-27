const { exec } = require('child_process');
const { promisify } = require('util');
const path = require('path');
const fs = require('fs');

const execAsync = promisify(exec);

async function testEdgeTTS() {
    const text = "Hello, this is a test of the audio generation system. How are you today?";
    const voice = "en-US-EmmaNeural";
    const audioPath = path.join(__dirname, 'test_audio.mp3');
    const tempTextFile = path.join(__dirname, 'test_text.txt');

    fs.writeFileSync(tempTextFile, text, 'utf-8');

    try {
        console.log(`Testing edge-tts with voice: ${voice}`);
        const edgeCmd = `python -m edge_tts --voice ${voice} --file "${tempTextFile}" --write-media "${audioPath}"`;
        await execAsync(edgeCmd);
        
        if (fs.existsSync(audioPath)) {
            const stats = fs.statSync(audioPath);
            console.log(`Success! Audio file created: ${audioPath} (${stats.size} bytes)`);
        } else {
            console.error('Failed: Audio file was not created.');
        }
    } catch (error) {
        console.error('Error during edge-tts execution:', error.message);
    } finally {
        if (fs.existsSync(tempTextFile)) fs.unlinkSync(tempTextFile);
        if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
    }
}

testEdgeTTS();
