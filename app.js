(() => {
  const DB_NAME = "oilGasElectricalArchive";
  const STORE = "documents";
  const addBtn = document.getElementById("addBtn");
  const fileInput = document.getElementById("fileInput");
  const status = document.getElementById("status");
  const fileList = document.getElementById("fileList");
  const searchInput = document.getElementById("searchInput");

  function setStatus(message) { status.textContent = message; }

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("مرورگر این گوشی ذخیره‌سازی محلی را پشتیبانی نمی‌کند."));
        return;
      }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("خطا در بازکردن پایگاه داده"));
    });
  }

  async function saveFile(file) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).add({
        name: file.name,
        type: file.type || "نوع فایل مشخص نیست",
        size: file.size,
        addedAt: new Date().toISOString(),
        blob: file
      });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("ذخیره فایل انجام نشد")); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error("عملیات ذخیره لغو شد")); };
    });
  }

  async function getFiles() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => { const rows = req.result || []; db.close(); resolve(rows); };
      req.onerror = () => { db.close(); reject(req.error); };
    });
  }

  function readableSize(bytes) {
    if (bytes < 1024) return bytes + " بایت";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " کیلوبایت";
    return (bytes / (1024 * 1024)).toFixed(1) + " مگابایت";
  }

  async function render() {
    try {
      const q = (searchInput.value || "").trim().toLowerCase();
      const files = await getFiles();
      const filtered = files.filter(f => f.name.toLowerCase().includes(q));
      fileList.innerHTML = "";
      if (!filtered.length) {
        const div = document.createElement("div");
        div.className = "empty";
        div.textContent = files.length ? "موردی با این عبارت پیدا نشد." : "هنوز مدرکی در آرشیو ثبت نشده است.";
        fileList.appendChild(div);
        return;
      }
      filtered.sort((a,b) => b.id - a.id).forEach(f => {
        const item = document.createElement("div");
        item.className = "file";
        const name = document.createElement("strong");
        name.textContent = f.name;
        const meta = document.createElement("small");
        meta.textContent = readableSize(f.size) + " — " + new Date(f.addedAt).toLocaleString("fa-IR");
        const open = document.createElement("button");
        open.type = "button";
        open.textContent = "باز کردن فایل";
        open.style.marginTop = "9px";
        open.addEventListener("click", () => {
          const url = URL.createObjectURL(f.blob);
          const tab = window.open(url, "_blank");
          if (!tab) {
            const a = document.createElement("a");
            a.href = url; a.download = f.name; a.click();
          }
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        });
        item.append(name, meta, open);
        fileList.appendChild(item);
      });
    } catch (err) {
      fileList.textContent = "خطا در خواندن آرشیو: " + (err.message || err);
    }
  }

  // Important: input.click() runs directly inside the real button click handler.
  addBtn.addEventListener("click", () => {
    setStatus("در حال بازکردن انتخاب‌گر فایل گوشی...");
    fileInput.click();
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      setStatus("فایلی انتخاب نشد.");
      return;
    }
    try {
      setStatus("در حال ذخیره: " + file.name);
      await saveFile(file);
      setStatus("مدرک با موفقیت ذخیره شد: " + file.name);
      fileInput.value = "";
      await render();
    } catch (err) {
      setStatus("ذخیره انجام نشد: " + (err.message || err));
    }
  });

  searchInput.addEventListener("input", render);
  render();
})(); 
