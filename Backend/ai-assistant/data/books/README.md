# Books se AI ko sikhana

1. Apni medical books, ebooks, guidelines ya research papers ki **PDF files is folder mein daal do**.
   Sub-folder bhi chalega.
2. Claude Code mein `/learn-books` likho.
3. Claude har book padhega aur jo seekhega use `data/training/` mein likh dega. Ye files hain:
   `diseases/book_<naam>.csv`, `qa/book_<naam>.csv`, `disease_medicines/book_<naam>.csv` aur `synonyms/book_<naam>.csv`.
4. Uske baad `Backend` folder mein `npm run ai:train` chalao. AI nayi learning se train ho jayega.

Books git ya database mein nahi jaati. Padhne ke baad aap inhe yahan se hata sakte ho, learning waisi hi rahegi.
Agar kisi book ki learning pasand nahi aayi, toh uski `book_<naam>.csv` files delete karke dobara `npm run ai:train` chalao.

`npm run ai:books` chalane se pata chalta hai ki kaunsi book kitni padhi ja chuki hai.
Scanned PDF (sirf photo wali) se text nahi nikalta. Unki text wali PDF do.
