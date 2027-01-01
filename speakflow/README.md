# SpeakFlow

[Open SpeakFlow](https://ajeetchoubey.github.io/speakflow/)

A voice-following teleprompter for English and Hindi. Paste a script or import a text file, choose a language and select **Start**. Allow microphone access for voice follow. The first session downloads about 36 MB of speech assets. You can also use **Auto scroll** without a microphone.

- Select any word to jump to it. Amber marks indicate possible differences between your script and what the speech engine heard.
- Adjust the font size, reading line and scroll speed. Use mirror mode with teleprompter glass.
- Space pauses or resumes. The arrow keys move between lines or words. Press F for full screen and M to mirror.

## Privacy

TinyASR processes microphone audio in the browser. The script and settings are saved locally in the current browser profile. Scripts are accessible to others using that profile. The browser fetches the speech model and runtime from GitHub and caches verified assets when possible.

## Local development

From the repository root run `python3 -m http.server 8080` and open [the local app](http://localhost:8080/speakflow/). Use HTTPS or localhost for microphone access. Run `node speakflow/test.mjs` with Node.js 22.12 or newer to test script following. There is no build step.

## Credits

[Telegram TinyASR](https://github.com/dkaraush/tinyasr) ([Apache 2.0](tinyasr-license.txt)), [Silero VAD](silero-license.txt) and [DM Sans](dm-sans-license.txt).
