# คลังศัพท์สำหรับเตรียมเรียนที่ BU

คลังนี้เป็นแบบฝึกของ Early Bird ที่เขียนเพิ่มจากหัวข้อรายวิชา ไม่ใช่เอกสารหรือเกณฑ์สอบที่มหาวิทยาลัยรับรอง

## ลองใช้

- เปิด [คลังศัพท์ BU](https://kawinthorn11-collab.github.io/early-bird/#/plan/words) หรือใช้ปุ่มค้นหาของเว็บ ค้นภาษาอังกฤษ ภาษาไทย หรือรหัสวิชา แล้วเลือกหัวข้อที่สนใจ เช่น [mind map จาก GE011](https://kawinthorn11-collab.github.io/early-bird/#/course/GE011/GE011-U1/term-5)
- ฟังประโยคก่อน ถ้ายังจับไม่ทัน ให้ลดความเร็วหรือเปิดประโยค อ่านตัวเลือกภาษาอังกฤษแล้วเลือกความหมายที่เหมาะกับประโยค แปลไทยเมื่อขอเท่านั้น
- หลังเฉลย ให้ลองฟังคำเดี่ยวแล้วพูดตาม ฟังคำอธิบายอีกครั้ง ปิดหน้าจอแล้วอธิบายด้วยคำของตัวเอง
- กด **เก็บคำ** เพื่อเขียนประโยคใน [สมุดศัพท์](https://kawinthorn11-collab.github.io/early-bird/#/words) แล้วทวนโดยเติมคำในช่องว่าง หรือกรองเป็นกลุ่มแล้วเลือกปุ่มหูฟังเพื่อเปิด [วิทยุคำที่เก็บ](https://kawinthorn11-collab.github.io/early-bird/#/radio/words) ข้อความที่แก้เองใช้เสียงอ่านของอุปกรณ์
- ถ้าคำเดียวกันมีหลายความหมาย ลองหา `credit` ใน ENL181 และ CO301 แล้วสังเกตว่าแต่ละประโยคพูดถึงหน่วยกิตหรือการให้เครดิตคนทำงาน
- คลังศัพท์เป็นพื้นที่ลองฝึก การเปิดบัตรจากเมนูหรือผลค้นหาไม่เปลี่ยนจุดเรียนค้างในวิชา เมื่อเรียนจากหน้าหน่วย ระบบจำคำที่ทำผ่านและคำล่าสุดให้

## ที่มาของคำอธิบาย

ใน 36 วิชาที่มีเนื้อหาเตรียมเรียน 244 หน่วย มีบัตร 1,993 รายการและคำหรือวลีที่ใช้เป็นหัวข้อ 1,397 แบบ บางคำปรากฏในหลายวิชา คำอธิบายและประโยคภาษาอังกฤษแต่งสำหรับแบบฝึกนี้ ตัวอย่างสั้นมุ่งให้ผู้เรียนเดาจากบริบท คำแปลไทยมาจากรายการศัพท์ประจำหน่วย เนื้อหาวิชาเฉพาะมีแหล่งอ่านเพิ่มเติมดังนี้

- ภาษาศาสตร์และเสียงพูด อ่าน [Essentials of Linguistics 2e](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/), [Weak forms ของ British Council](https://www.teachingenglish.org.uk/professional-development/teachers/teaching-knowledge-database/t-w/weak-forms) และ [Matched-Guise Technique](https://www.cambridge.org/core/books/abs/research-methods-in-language-attitudes/matchedguise-technique/91729A40F9D2F2DA0F7B22DE61D3244B)
- วรรณกรรมและละคร อ่าน [The Globe](https://www.shakespearesglobe.com/discover/shakespeares-world/the-globe/), [Transcendentalism](https://plato.stanford.edu/entries/transcendentalism/) และ [Soliloquy](https://www.poetryfoundation.org/education/glossary/soliloquy)
- กระบวนการคิด อ่าน [SCAMPER](https://cris.utoronto.ca/facilitation-toolkit/scamper/) และ [Six Thinking Hats](https://www.debonogroup.com/services/core-programs/six-thinking-hats/)
- แนวคิดธุรกิจ สิทธิในผลงาน และการเงิน อ่าน [WIPO](https://www.wipo.int/en/web/about-ip/), [Creative Commons](https://creativecommons.org/cc-licenses/) และ [Investor.gov](https://www.investor.gov/introduction-investing/getting-started/asset-allocation)

## ดูแลเนื้อหาและเสียง

- `campus-vocabulary.json` เก็บความหมาย ประโยค และคำที่ต้องการให้ฟังหากหัวข้อยาวกว่าเนื้อหาในประโยค ค้นจากรหัสหน่วยและคำก่อน เช่น `CO301-U5:credit` แล้วจึงใช้คำกลาง
- `campus-term-counts.json` ใช้ตรวจหมายเลขบัตรบนเว็บและลิงก์สำหรับ Notion หากเพิ่มศัพท์ในไฟล์รายวิชา ให้อัปเดตจำนวนของหน่วยนั้นด้วย ลำดับเดิมเป็นส่วนหนึ่งของลิงก์และรหัสในสมุดศัพท์
- `scripts/tts/term-jobs.mjs` สร้างรายการประโยค ส่วน `scripts/tts/term-support.mjs` สร้างรายการคำอ่านและคำอธิบายแยกกัน ผู้ทำแบบฝึกจึงฟังคำใบ้ได้ก่อนเปิดเฉลย เสียงอ่านคำรวมวลีจากด่านหลักและฉากในร้านด้วย
- ใช้ [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) บนเครื่องกับ FFmpeg ตามวิธีติดตั้งใน `scripts/tts/kokoro_tts.py` จากโฟลเดอร์หลัก คำสั่งต่อไปนี้จะสร้างเฉพาะไฟล์ที่ยังขาด การเปลี่ยนคำอ่านของข้อความเดิมให้ระบุรหัสไฟล์ท้ายคำสั่งสร้างรายการเพื่อบันทึกซ้ำ

```sh
node scripts/tts/term-support.mjs index
node scripts/tts/term-jobs.mjs | ~/.cache/early-bird-tts/bin/python scripts/tts/kokoro_tts.py
node scripts/tts/term-support.mjs gloss | ~/.cache/early-bird-tts/bin/python scripts/tts/kokoro_tts.py
node scripts/tts/term-support.mjs words | ~/.cache/early-bird-tts/bin/python scripts/tts/kokoro_tts.py
npm test
npm run validate
npm run build
```

ก่อนเผยแพร่ ให้ฟังตัวอย่างเสียงคำย่อ คำพ้องรูป และเสียงที่เปลี่ยน ตรวจว่าเครื่องหมายเน้นตรงกับคำจริง และดูขนาดชุดเว็บหลังสร้างเสร็จ ไฟล์ `scripts/archived-narration.json` ระบุเฉพาะเสียงบรรยายไทยที่เลิกใช้จาก `scene.say` ในรุ่น 400ee342 และ f6b1aafe ซึ่งตรวจเทียบกับบทและข้อความปัจจุบันแล้ว ไฟล์ต้นฉบับยังอยู่ใน Git และสคริปต์เผยแพร่จะเก็บเสียงไว้หากมีการใช้ในบทเรียนอีกครั้ง
