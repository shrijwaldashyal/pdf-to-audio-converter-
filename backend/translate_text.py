import sys
import os
from deep_translator import GoogleTranslator

def main():
    if len(sys.argv) < 3:
        print("Usage: python translate_text.py <target_lang> <input_file> <output_file>")
        return

    target_lang = sys.argv[1]
    input_file = sys.argv[2]
    output_file = sys.argv[3]

    try:
        with open(input_file, 'r', encoding='utf-8') as f:
            text = f.read()

        print(f"Input text length: {len(text)} characters")
        if not text.strip():
            print("Warning: Input text is empty")
            with open(output_file, 'w', encoding='utf-8') as f:
                f.write("")
            return

        # Manually chunk text to ensure full translation of large files
        max_chunk = 4500
        chunks = [text[i:i + max_chunk] for i in range(0, len(text), max_chunk)]
        
        translator = GoogleTranslator(source='auto', target=target_lang)
        translated_chunks = []
        
        print(f"Translating {len(chunks)} chunks...")
        for i, chunk in enumerate(chunks):
            if chunk.strip():
                try:
                    res = translator.translate(chunk)
                    translated_chunks.append(res)
                except Exception as chunk_err:
                    print(f"Error in chunk {i+1}: {str(chunk_err)}", file=sys.stderr)
                    translated_chunks.append(chunk) # Fallback to original
            else:
                translated_chunks.append(chunk)
            print(f"Chunk {i+1}/{len(chunks)} complete")

        translated = " ".join(translated_chunks)
        print(f"Output text length: {len(translated)} characters")

        with open(output_file, 'w', encoding='utf-8') as f:
            f.write(translated)
        
        print("Translation successful")
    except Exception as e:
        print(f"Error during translation: {str(e)}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
