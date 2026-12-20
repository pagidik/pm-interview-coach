# PM Interview Coach

Practice a product interview out loud. Answer one question against the clock, handle a follow-up, then compare your second attempt with your first.

**[Download the app](https://github.com/pagidik/pm-interview-coach/archive/refs/heads/master.zip)** · Unzip the folder and open `index.html` in a modern browser. The 20-question bank and timed rehearsals work offline without an account, subscription or API key.

![Timed practice with a product question, scratchpad and optional microphone](docs/rehearsal.png)

## Try a three-minute interview

1. Choose a topic and select **Start rehearsal**, or open any question and choose **Rehearse this question**.
2. Keep the two-minute timer or switch to one or four minutes. Speak out loud or use the scratchpad. Turn on **Record my voice** if you want playback.
3. Finish your answer, then start the one-minute follow-up. Each question has its own follow-up and checklist.
4. Listen back and check what you covered. Write down one thing to change. **Save review** records the timing, checks and goal. Saving scratchpads is optional.
5. Pick **Try again** to compare attempts, **Print review** for a copy, or **Next question** to continue.

Reviews are self-assessments. The queue puts overdue questions first, then ones you have yet to try. Checking zero or one item schedules a review in one day, two items in three days, and all three in a week. **Mark practiced** in the question bank tracks written practice separately.

### See what changed on a retry

Two answers can both get two checks out of three for different reasons. After you save a retry, the coach compares each item with the previous attempt on the same question. **Newly checked** shows what you added. **To revisit** flags an item you checked before and left unchecked this time. Open **History → Review details** to see the comparison later. The comparison comes from your own checkmarks and updates when you import or delete earlier reviews.

## Keep control of your data

- The rehearsal page loads local assets and sends no API requests. Recording is optional. Download any audio you want to keep before you retry or leave. Recordings are never saved to history.
- **History** holds the latest 80 reviews in browser storage. Delete individual reviews there. Browser storage may vary by folder when opening local files. Use the same local server address below for consistent storage.
- **History → Move progress between devices** exports dates, question IDs, times and checks as JSON. You can opt into including saved scratchpads and goals in plain text. Keep that file private. Imports skip existing reviews and stop if the merged history would exceed 80. The file excludes recordings, written bank drafts, settings and keys.
- The question bank saves written drafts, practice marks, the selected category, optional background and model preference in the browser. Keep confidential details out of your answers.
- **AI settings** is optional. Requesting written feedback sends the prompt, answer and optional background to Anthropic. Generating questions sends the company, role, category and optional background. Requests use your own Anthropic API key and may incur charges. New keys stay in page memory until you reload or leave. If an older version saved a key, open settings and save again to remove the stored copy. Clear the field before saving to disconnect.

## Optional local server

From the extracted folder, install the Python dependency in a virtual environment and start the server.

```sh
python -m pip install -r requirements.txt
python app.py
```

Open [127.0.0.1:5050](http://127.0.0.1:5050/). A localhost origin is also useful if your browser restricts microphone access on local files.

The optional Flask API keeps the earlier endpoints. `GET /api/questions` serves the shared 20 questions plus four career questions for API clients. `POST /api/feedback` and `POST /api/generate_question` use a caller-supplied `api_key`. Set `COACH_MODEL` to choose a model for the Python endpoints. The browser's optional AI tools call Anthropic directly using the model in **AI settings**.

## Development

Keep question IDs stable so that old drafts and reviews still open. The array in [questions.js](questions.js) is JSON shared by the browser, Node tests and Flask. A new question needs a hint, a follow-up, and one specific self-review criterion.

Run the unit checks with a recent Node.js and the Python dependency above.

```sh
node --test tests/practice.test.cjs
python -m unittest discover -s tests
```

The optional browser checks use synthetic microphone input, a temporary profile and simulated API responses.

```sh
npm install --no-save --package-lock=false playwright@1.57.0
npx playwright install chromium
node tests/browser.cjs
```

Set `COACH_CHANNEL=chrome` to use an installed Chrome browser instead of the bundled Chromium browser.

[MIT license](LICENSE)
