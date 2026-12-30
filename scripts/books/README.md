# หนังสือภาพและด่านฟังวลี

อ่านจากไดเรกทอรีหลักของโปรเจกต์ มีไฟล์เสียงและดัชนีพร้อมใช้ใน Git แล้ว การรันเว็บและการ build ปกติใช้ Node.js 22.18 ขึ้นไปในสาย 22 ได้เลย กระบวนการด้านล่างใช้เมื่อต้องการแก้เนื้อหาหรือทดสอบไฟล์สื่อ

## เมื่อปรับหนังสือ

- เก็บรหัสเล่มและลำดับหน้าเดิมไว้ เพราะการยืม บุ๊กมาร์ก คำศัพท์ที่เก็บ และลิงก์ใน Notion อ้างอิงข้อมูลนี้
- `content/library.json` ระบุชื่อเรื่องและจำนวนหน้า `public/books/<id>/` เก็บ PDF, `pages.json`, ภาพและเสียงแต่ละหน้า ปกใช้หมายเลข 0 และหน้าอ่านเริ่มที่ 1
- แก้หน้าอ่าน PDF และเสียงเล่าให้ตรงกัน ทบทวนผู้เขียน ผู้วาด เครดิต ใบอนุญาต แหล่งที่มา และคำชี้แจงการดัดแปลงด้วย ในเล่มที่แก้สำนวนให้ตั้ง `adapted` ไว้ในฉบับเว็บด้วย
- นิยามพื้นฐานอยู่ที่ `public/books/meanings.json` ใช้ `senses[page][word]` เฉพาะความหมายในหน้านั้น และ `usages[page][offset][word]` เมื่อคำเดียวกันบนหน้าเดียวกันมีหลายความหมาย ค่า offset นับตั้งแต่ตัวอักษรแรกของหน้าเป็น 0 หากแก้ข้อความต้องตรวจตำแหน่งใหม่
- `content/story-phrases.json` เป็นรายการวลี ความหมายอังกฤษ และรหัสหนังสือเมื่อความหมายใช้ได้เฉพาะเรื่องนั้น ใน `content/story-rounds.json` แต่ละข้ออ้างวลี รหัสเล่ม และหน้าที่คัดไว้ ใช้รหัสชุดเดิมเพื่อรักษาประวัติการเรียน หากเพิ่มชุด ให้อัปเดตชุดทดสอบและเผยแพร่ Worker ที่รู้จักลิงก์ชุดใหม่ด้วย
- ลิงก์ตัวอย่างในเว็บคือ `#/read/9101/2`, `#/books/listen` และ `#/books/phrases/cafe-01` ระบบเก็บประวัติการผ่านชุดในบัญชี และให้ XP ครั้งแรกของวัน การบันทึกเสียงพูดตามใช้ไฟล์ชั่วคราวในหน้าฝึก ไม่ส่งเข้าโมเดลหรือ Notion

## ตรวจสื่อที่มีอยู่

ใช้ Python 3.12, PyMuPDF, NumPy และ PyAV ในสภาพแวดล้อมแยกส่วน การตรวจไฟล์สื่อทำงานได้ในเครื่อง

```sh
python scripts/books/check-editions.py
python scripts/books/check-recordings.py
node scripts/curate-library-200.mjs --check
npm test
npm run validate
npm run build
```

`check-editions.py` เทียบตัวอักษรและตัวเลขโดยตัดช่องว่างและเครื่องหมายออก ตรวจขอบเขตเนื้อหาและหน้าเครดิต ควรเปิดดูหน้าที่เปลี่ยนเพื่อตรวจรูปแบบและเครื่องหมายวรรคตอนด้วย `check-recordings.py` ถอดรหัสเสียงทุกหน้าพร้อมไฟล์ศัพท์และนิยามชุดหนังสือ ตรวจระยะเวลา ระดับสัญญาณ และคำสุดท้ายของหน้า ยังคงต้องฟังตรวจการออกเสียงและจุดตัดที่แก้ไขด้วยตนเอง

## ทำเวลาไฮไลต์ใหม่เมื่อเปลี่ยนข้อความหรือเสียง

ใช้ FFmpeg, PyTorch, NumPy, Transformers และ num2words แยกที่เก็บโมเดลและคะแนนเสียงไว้นอก Git ใช้ [facebook/wav2vec2-base-960h](https://huggingface.co/facebook/wav2vec2-base-960h/tree/22aad52d435eb6dbaf354bdad9b0da84ce7d6156) รุ่นตามลิงก์ ใบอนุญาต Apache 2.0

```sh
scratch="$HOME/.cache/early-bird-alignment"
mkdir -p "$scratch/w2v"
hf download facebook/wav2vec2-base-960h \
  --revision 22aad52d435eb6dbaf354bdad9b0da84ce7d6156 \
  --local-dir "$scratch/w2v" model.safetensors config.json vocab.json
python scripts/books/score_readings.py "$scratch"
python scripts/books/align-readings.py "$scratch"
```

สคริปต์ตรวจ SHA-256 ของไฟล์โมเดลและตรวจเสียงจากไฟล์ `.webm` ของหนังสือ ผลการเทียบอยู่ใน `$scratch/review.json` ให้ฟังจุดที่ต้นฉบับกับคำที่ถอดได้ต่างกัน โดยเฉพาะชื่อเฉพาะ ตัวเลข คำพ้องรูป และช่วงพูดสั้น ๆ แล้วบันทึกเวลาหน่วยหนึ่งในร้อยวินาทีลงในหน้าอ่าน สามารถเติม `--book 9101` ในคำสั่ง Python ทั้งสองเพื่อทำเฉพาะเล่ม

```sh
python scripts/books/align-readings.py "$scratch" --write
node scripts/books/story-clips.mjs
node scripts/curate-library-200.mjs --catalog
```

ดัชนีประโยคของสมุดศัพท์อ้างเสียงหน้าเดิม ส่วนข้อความพร้อมแหล่งที่มาใน `public/books/listening.json` โหลดเมื่อเปิดคลังประโยคหรือด่านฟังวลี สองประโยคที่เขียนเหมือนกันในหน้าเดียวกันอาจใช้คลิปเดียวกันในสมุดศัพท์

## ปรับเสียงศัพท์และความหมาย

ใช้ Kokoro 0.9.4, soundfile และ FFmpeg ตามคำแนะนำใน `scripts/tts/kokoro_tts.py` รายการปกติจะข้ามไฟล์ที่มีอยู่ ถ้าต้องแก้เสียงในไฟล์ชื่อเดิม ให้ส่งคีย์ที่ต้องการหลัง `words` หรือ `gloss` แล้วตรวจไฟล์นั้นซ้ำ

```sh
node scripts/tts/story-support.mjs index
node scripts/tts/reader-jobs.mjs | python scripts/tts/kokoro_tts.py
node scripts/tts/story-support.mjs words | python scripts/tts/kokoro_tts.py
node scripts/tts/story-support.mjs gloss | python scripts/tts/kokoro_tts.py
```

ชื่อเฉพาะและคำเลียนเสียงบางคำใช้เสียงในประโยคหรือเสียงของอุปกรณ์ หลังเปลี่ยนเนื้อหาให้รันชุดตรวจด้านบนอีกครั้ง ตรวจขนาด `dist/` จากผล build ให้ไม่เกิน 1,000,000,000 ไบต์ และตรวจว่าหน้าอ่าน สมุดศัพท์ และวิทยุยังใช้เสียงถูกช่วง

## ตรวจแบบฝึกจาก PDF ผู้จัดทำ

ชั้น `#/books/workshop` ใช้ข้อมูลใน `content/editions.json` ที่มี `series: "workshop"` รวม 100 รายการ 9,695 หน้า แยกเป็นตำรา 37 รายการ กิจกรรม 27 รายการ บทฝึกจิตวิทยา 19 รายการ หนังสือภาพ 15 รายการ และคู่มือ 2 รายการ แต่ละรายการมีที่มา สิทธิ์การใช้ ขนาดไฟล์ SHA-256 และหน้าเริ่มฝึก ระดับภาษาเป็นการประเมินเพื่อช่วยเลือกอ่าน เล่มที่ไม่มีภาพปก หรือมีเพียงหน้าข้อความและกำหนดค่า `jacket` จะแสดงภาพประกอบของ Early Bird จาก `src/library-print-{a,b,c,d}.webp` ตามหัวข้อ หนังสือภาพ 15 เล่มที่อนุญาตให้แจกต่ออยู่ใน `public/books/pictures` โดยไม่แก้ไข PDF โปรดดูรายชื่อผู้จัดทำและสิทธิ์ของแต่ละเล่มใน [CREDITS.md](../../public/books/pictures/CREDITS.md) ฉบับอื่นเปิดจากเว็บไซต์ผู้จัดทำ

ข้อความที่อ่านออกเสียงและตำแหน่งคำของหนังสือภาพ PDF อยู่ใน `content/picture-readings` เริ่มเสียงที่หน้า 2 และจบก่อนหน้าเครดิต เวลานับเป็นร้อยส่วนของวินาที ใช้เลขหน้าจริงของ PDF สำหรับที่คั่นหน้าและสมุดศัพท์ ตรวจเฉพาะชุดที่แจกต่อได้ด้วย `node scripts/books/check-workshops.mjs --pictures` คำสั่งนี้ตรวจตำแหน่งภาพในกรอบ PDF และเทียบเนื้อหาทุกหน้ากับฉบับที่แสดงในแอปด้วย

```sh
node scripts/tts/picture-jobs.mjs | python scripts/tts/kokoro_tts.py
python scripts/books/score_readings.py "$scratch" --pictures
python scripts/books/align-readings.py "$scratch" --pictures
# ตรวจรายการใน pictures-review.json และฟังจุดที่ไม่แน่ใจก่อนบันทึก
python scripts/books/align-readings.py "$scratch" --pictures --write
node scripts/tts/story-support.mjs index
node scripts/tts/story-support.mjs words | python scripts/tts/kokoro_tts.py
node scripts/tts/story-support.mjs gloss | python scripts/tts/kokoro_tts.py
```

ไฟล์ที่ผ่านการฟังแก้เฉพาะจุดแล้วมีคำว่า Fire ในหน้า 4 ของ `pdf-fire-light` และเสียง Shhh ในหน้า 9 ของ `pdf-animal-sounds` กับ `public/story-words/shhh.webm` การสร้างใหม่ทั้งชุดต้องตรวจเสียงเหล่านี้อีกครั้ง ไฟล์เสียงที่มีอยู่จะถูกข้ามตามค่าเริ่มต้น ตรวจสำนวนประจำหน้าด้วย `npm test` หลังปรับคำใน `senses`

เมื่อตรวจฉบับใหม่ ให้ใช้สำเนาที่มีสิทธิ์อ่าน ตั้งชื่อไฟล์ตามรหัส เช่น `pdf-paycheck-math.pdf` ในโฟลเดอร์ส่วนตัวนอกโครงการ คำสั่งนี้ทำงานแบบออฟไลน์ ใช้ PDF.js ตรวจไฟล์ จำนวนหน้า และคำเป้าหมายบนหน้าเริ่มอ่านโดยไม่เผยแพร่ข้อความหรือไฟล์

```sh
node scripts/books/check-workshops.mjs /path/to/private/editions
```

หากฉบับใหม่ต่างจากข้อมูลเดิม ให้ตรวจลิงก์ เครดิต หน้าแนะนำและแบบฝึกก่อนปรับปรุงรายการ ระวังบุ๊กมาร์กเก่าหากเลขหน้าเปลี่ยน เอกสารที่กำหนด `directOnly` ให้เปิดโดยตรงหรือเลือกจากเครื่องเท่านั้น คำหลัก ตัวอย่าง คำถาม คำตอบ และคำอธิบายภาษาอังกฤษในแบบฝึกเป็นเนื้อหาสำหรับผู้เรียนที่เขียนเพิ่ม แยกจากเนื้อหาใน PDF

## การฟังในด่านและร้านอาหาร

เสียงเป้าหมายของ 246 ด่านมาจาก `content/b2/fieldwork.json` ประโยคในร้านใช้ `content/shift.json`, `content/shift-followup.json` และ `content/diner.json` มีเสียงจากร้านรวม 162 ประโยค เมื่อแก้เสียงหรือข้อความ ให้ใช้โมเดลและโฟลเดอร์ชั่วคราวเดียวกับการจับเวลาในหนังสือ

```sh
python scripts/books/score_readings.py "$scratch" --lessons
python scripts/books/align-readings.py "$scratch" --lessons
# ตรวจ $scratch/lesson-review.json ก่อนปรับดัชนี
python scripts/books/align-readings.py "$scratch" --lessons --write
```

ตัวเลือก `--write` จะบันทึกเวลาเป็นหน่วยหนึ่งในร้อยวินาที พร้อมระดับเสียง 43 ช่วงของแต่ละประโยคที่คำนวณจากไฟล์ต้นฉบับ ลงใน `content/b2/course-timing.json` และ `content/b2/shift-timing.json` ค่า `source` อ้างอิงทั้งรหัส ข้อความ และไฟล์เสียง เพื่อให้ชุดทดสอบแจ้งเตือนเมื่อเสียงกับดัชนีเป็นคนละรุ่น

กลุ่มคำ 1,010 ช่วงใน `content/b2/minute.json` ใช้เสียงอ่านแยกด้วย Kokoro ในเครื่อง บันทึกครั้งเดียวต่อวลีที่มีตัวสะกดและเครื่องหมายวรรคตอนเหมือนกัน ตรวจคำที่ออกเสียงได้มากกว่าหนึ่งแบบกับประโยคเต็ม เช่น *I read* ใน I39 ถ้าต้องการสร้างใหม่เฉพาะบท เติมรหัสบทท้ายคำสั่งแรก เช่น `node scripts/tts/echo-jobs.mjs I39`

```sh
node scripts/tts/echo-jobs.mjs | python scripts/tts/kokoro_tts.py
python scripts/books/check-recordings.py --lessons
npm test
npm run build
```

ระหว่างทดสอบหน้าเว็บ ลองกด **ฟังตัวอย่าง** ตอบผิดแล้วลองใหม่ จากนั้นเล่น **เว้นให้พูดตาม** สลับไปฟังประโยคเต็ม ปิดระหว่างรอ แล้วตรวจว่าเสียงช่วงถัดไปไม่เริ่มเอง รอบสามครั้งของด่านหลักจะซ่อนข้อความในรอบแรกและไฮไลต์ตามเสียงในสองรอบหลัง
