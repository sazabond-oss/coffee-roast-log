import { useState, useEffect, useRef, useCallback } from "react";

// ===== IndexedDB for images =====
const DB_NAME = "CoffeeRoastDB";
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("photos")) {
        db.createObjectStore("photos", { keyPath: "id" });
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

async function savePhoto(photo) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("photos", "readwrite");
    tx.objectStore("photos").put(photo);
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

async function getPhoto(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("photos", "readonly");
    const req = tx.objectStore("photos").get(id);
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

async function getAllPhotos() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("photos", "readonly");
    const req = tx.objectStore("photos").getAll();
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

async function deletePhoto(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("photos", "readwrite");
    tx.objectStore("photos").delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

// ===== Image compression =====
function compressImage(file, maxSize = 1600, quality = 0.80) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width, h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) { h = Math.round(h * maxSize / w); w = maxSize; }
          else { w = Math.round(w * maxSize / h); h = maxSize; }
        }
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function compressThumb(dataUrl, size = 200) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const min = Math.min(img.width, img.height);
      const sx = (img.width - min) / 2, sy = (img.height - min) / 2;
      canvas.width = size; canvas.height = size;
      canvas.getContext("2d").drawImage(img, sx, sy, min, min, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.70));
    };
    img.src = dataUrl;
  });
}

// ===== localStorage helpers =====
function loadLogs() {
  try { return JSON.parse(localStorage.getItem("roastLogs") || "[]"); } catch { return []; }
}
function saveLogs(logs) {
  localStorage.setItem("roastLogs", JSON.stringify(logs));
}
function loadBeans() {
  try { return JSON.parse(localStorage.getItem("beanMaster") || "[]"); } catch { return []; }
}
function saveBeans(beans) {
  localStorage.setItem("beanMaster", JSON.stringify(beans));
}

// ===== Formatting helpers =====
function fmtTime(sec) {
  if (sec == null || sec === "") return "-";
  const s = Math.round(Number(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}
function fmtRatio(r) {
  if (r == null || r === "") return "-";
  return (Number(r) * 100).toFixed(1) + "%";
}
function fmtDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getDate()).padStart(2,"0")} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}
function nowISO() {
  return new Date().toISOString();
}
function genId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
}

// ===== CSV Export =====
function exportCSV(logs) {
  const header = ["焙煎日時","日付","豆名","投入量(g)","目標焙煎度","1ハゼ開始(秒)","1ハゼ開始(分)","1ハゼ温度","焙煎完了(秒)","焙煎完了(分)","焙煎完了温度","デベロップ時間(秒)","デベロップ比","焙煎メモ","外観メモ","チャフ残り","焼きムラ","膨らみ","酸味","甘味","ボディ","雑味","総合点","評価値","味メモ","写真枚数","代表写真ID"];
  const rows = logs.map(l => [
    l.roastDateTime || "",
    l.roastDateTime ? l.roastDateTime.slice(0,10) : "",
    l.beanName || "",
    l.inputWeight || "",
    l.targetRoastLevel || "",
    l.firstCrackSeconds != null ? l.firstCrackSeconds : "",
    l.firstCrackSeconds != null ? (l.firstCrackSeconds/60).toFixed(2) : "",
    l.firstCrackTemp || "",
    l.finishSeconds != null ? l.finishSeconds : "",
    l.finishSeconds != null ? (l.finishSeconds/60).toFixed(2) : "",
    l.finishTemp || "",
    l.developmentSeconds != null ? l.developmentSeconds : "",
    l.developmentRatio != null ? l.developmentRatio.toFixed(4) : "",
    l.roastMemo || "",
    l.appearanceMemo || "",
    l.chaffScore || "",
    l.unevennessScore || "",
    l.expansionScore || "",
    l.acidity || "",
    l.sweetness || "",
    l.body || "",
    l.offFlavor || "",
    l.totalScore != null ? l.totalScore : "",
    l.rating || "",
    l.tasteMemo || "",
    (l.photoIds || []).length,
    (l.photoIds || [])[0] || "",
  ]);
  const bom = "\uFEFF";
  const csv = bom + [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = `roast_log_${new Date().toISOString().slice(0,10)}.csv`; a.click();
  URL.revokeObjectURL(url);
}

// ===== JSON Backup =====
async function exportBackup(logs, beans) {
  const photos = await getAllPhotos();
  const data = { version: 1, exportedAt: nowISO(), logs, beans, photos };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = `roast_backup_${new Date().toISOString().slice(0,10)}.json`; a.click();
  URL.revokeObjectURL(url);
}

async function importBackup(file, setLogs, setBeans) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target.result);
        const logs = data.logs || [];
        const beans = data.beans || [];
        const photos = data.photos || [];
        saveLogs(logs); setLogs(logs);
        saveBeans(beans); setBeans(beans);
        for (const p of photos) { await savePhoto(p); }
        resolve();
      } catch (err) { reject(err); }
    };
    reader.readAsText(file);
  });
}

// ===== Score colors =====
function ratingColor(v) {
  if (!v) return "#888";
  if (v >= 8) return "#22c55e";
  if (v >= 6) return "#eab308";
  if (v >= 4) return "#f97316";
  return "#ef4444";
}

// ===== Star/Score input =====
function ScoreInput({ value, onChange, max = 5, label }) {
  return (
    <div className="flex items-center gap-2">
      {label && <span className="text-sm text-amber-200/70 w-20">{label}</span>}
      <div className="flex gap-1">
        {Array.from({ length: max }, (_, i) => i + 1).map(i => (
          <button
            key={i}
            type="button"
            onClick={() => onChange(i === value ? 0 : i)}
            className="transition-all"
            style={{
              width: 36, height: 36, borderRadius: 6,
              background: i <= value ? "#d97706" : "#3b2a1a",
              color: i <= value ? "#fff" : "#666",
              border: "1px solid " + (i <= value ? "#d97706" : "#3b2a1a"),
              fontSize: 15, fontWeight: 700,
            }}
          >{i}</button>
        ))}
      </div>
      <span style={{ color: "#d97706", fontWeight: 700, minWidth: 20 }}>{value || "-"}</span>
    </div>
  );
}

function RatingInput({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1">
      {Array.from({ length: 10 }, (_, i) => i + 1).map(i => (
        <button
          key={i}
          type="button"
          onClick={() => onChange(i === value ? 0 : i)}
          style={{
            width: 40, height: 40, borderRadius: 8,
            background: i <= value ? ratingColor(i) : "#3b2a1a",
            color: "#fff", fontWeight: 800, fontSize: 16,
            border: "2px solid " + (i <= value ? ratingColor(i) : "#3b2a1a"),
            transition: "all 0.15s",
          }}
        >{i}</button>
      ))}
    </div>
  );
}

// ===== Input components =====
const inputStyle = {
  background: "#1c1008",
  border: "1px solid #3b2a1a",
  borderRadius: 8,
  color: "#f5e6c8",
  padding: "10px 14px",
  fontSize: 16,
  width: "100%",
  outline: "none",
};

function TextInput({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label style={{ color: "#a37752", fontSize: 13, fontWeight: 600 }}>{label}</label>}
      <input type={type} value={value || ""} onChange={e => onChange(e.target.value)}
        placeholder={placeholder} style={inputStyle} />
    </div>
  );
}

function TextArea({ label, value, onChange, placeholder, rows = 3 }) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label style={{ color: "#a37752", fontSize: 13, fontWeight: 600 }}>{label}</label>}
      <textarea value={value || ""} onChange={e => onChange(e.target.value)}
        placeholder={placeholder} rows={rows}
        style={{ ...inputStyle, resize: "vertical" }} />
    </div>
  );
}

function SelectInput({ label, value, onChange, options }) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label style={{ color: "#a37752", fontSize: 13, fontWeight: 600 }}>{label}</label>}
      <select value={value || ""} onChange={e => onChange(e.target.value)}
        style={{ ...inputStyle, appearance: "none" }}>
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

// ===== Section card =====
function Card({ children, className = "" }) {
  return (
    <div className={className} style={{
      background: "#1c1008",
      border: "1px solid #3b2a1a",
      borderRadius: 12,
      padding: "16px",
      marginBottom: 12,
    }}>{children}</div>
  );
}

function SectionTitle({ children }) {
  return (
    <div style={{ color: "#d97706", fontWeight: 700, fontSize: 14, letterSpacing: "0.1em", marginBottom: 12, borderBottom: "1px solid #3b2a1a", paddingBottom: 6 }}>
      {children}
    </div>
  );
}

// ===== Top nav =====
function TopBar({ title, onBack }) {
  return (
    <div style={{
      position: "sticky", top: 0, zIndex: 50,
      background: "#0d0804",
      borderBottom: "1px solid #3b2a1a",
      padding: "12px 16px",
      display: "flex", alignItems: "center", gap: 12,
    }}>
      {onBack && (
        <button onClick={onBack} style={{
          background: "none", border: "none", color: "#d97706",
          fontSize: 22, cursor: "pointer", padding: "0 4px",
        }}>←</button>
      )}
      <span style={{ color: "#f5e6c8", fontWeight: 700, fontSize: 18 }}>{title}</span>
    </div>
  );
}

// ===== Bean selector with history =====
function BeanSelector({ value, onChange, logs, beans, onAddBean }) {
  const [mode, setMode] = useState(beans.length > 0 ? "select" : "new");
  const [newName, setNewName] = useState("");
  const [search, setSearch] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const beanNames = [...new Set([
    ...beans.map(b => b.beanName),
    ...logs.map(l => l.beanName).filter(Boolean),
  ])].sort();

  const filtered = beanNames.filter(n => n.includes(search));

  const lastLog = value
    ? [...logs].filter(l => l.beanName === value && l.finishSeconds).sort((a, b) => new Date(b.roastDateTime) - new Date(a.roastDateTime))[0]
    : null;

  return (
    <div className="flex flex-col gap-2">
      <label style={{ color: "#a37752", fontSize: 13, fontWeight: 600 }}>豆名</label>
      <div className="flex gap-2 mb-1">
        <button type="button"
          onClick={() => setMode("select")}
          style={{
            flex: 1, padding: "8px", borderRadius: 8, fontWeight: 700, fontSize: 13,
            background: mode === "select" ? "#d97706" : "#1c1008",
            color: mode === "select" ? "#fff" : "#a37752",
            border: "1px solid #3b2a1a",
          }}>履歴から選ぶ</button>
        <button type="button"
          onClick={() => setMode("new")}
          style={{
            flex: 1, padding: "8px", borderRadius: 8, fontWeight: 700, fontSize: 13,
            background: mode === "new" ? "#d97706" : "#1c1008",
            color: mode === "new" ? "#fff" : "#a37752",
            border: "1px solid #3b2a1a",
          }}>新規入力</button>
      </div>

      {mode === "select" ? (
        <>
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="豆名で絞り込み..." style={inputStyle} />
          <div style={{ maxHeight: 200, overflowY: "auto", border: "1px solid #3b2a1a", borderRadius: 8 }}>
            {filtered.length === 0 && (
              <div style={{ padding: 12, color: "#666", fontSize: 14 }}>該当なし</div>
            )}
            {filtered.map(n => (
              <button key={n} type="button"
                onClick={() => { onChange(n); setShowHistory(true); }}
                style={{
                  display: "block", width: "100%", textAlign: "left",
                  padding: "10px 14px", background: value === n ? "#3b2a1a" : "transparent",
                  color: value === n ? "#d97706" : "#f5e6c8", border: "none",
                  borderBottom: "1px solid #3b2a1a", fontSize: 15, cursor: "pointer",
                }}>{n}</button>
            ))}
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <input value={newName} onChange={e => setNewName(e.target.value)}
            placeholder="新しい豆名を入力..." style={{ ...inputStyle, flex: 1 }} />
          <button type="button"
            onClick={() => { if (newName.trim()) { onChange(newName.trim()); onAddBean(newName.trim()); setNewName(""); } }}
            style={{
              background: "#d97706", color: "#fff", border: "none",
              borderRadius: 8, padding: "10px 16px", fontWeight: 700, fontSize: 14, cursor: "pointer",
            }}>登録</button>
        </div>
      )}

      {value && (
        <div style={{ background: "#0d0804", border: "1px solid #3b2a1a", borderRadius: 8, padding: 12 }}>
          <div style={{ color: "#d97706", fontWeight: 700, fontSize: 14, marginBottom: 6 }}>
            選択中：{value}
          </div>
          {lastLog ? (
            <div className="flex flex-col gap-1" style={{ fontSize: 13, color: "#a37752" }}>
              <div>前回：{fmtDate(lastLog.roastDateTime)}</div>
              <div>1ハゼ：{fmtTime(lastLog.firstCrackSeconds)} / 焙煎完了：{fmtTime(lastLog.finishSeconds)}</div>
              <div>デベロップ比：{fmtRatio(lastLog.developmentRatio)} / 評価：{lastLog.rating || "-"}/10</div>
              {lastLog.tasteMemo && <div>味メモ：{lastLog.tasteMemo}</div>}
            </div>
          ) : (
            <div style={{ fontSize: 13, color: "#666" }}>焙煎履歴なし</div>
          )}
        </div>
      )}
    </div>
  );
}

// ===== Photo manager =====
function PhotoManager({ photoIds, onPhotosChange, roastId }) {
  const [photos, setPhotos] = useState([]);
  const fileRef = useRef();

  useEffect(() => {
    let active = true;
    Promise.all((photoIds || []).map(id => getPhoto(id))).then(ps => {
      if (active) setPhotos(ps.filter(Boolean));
    });
    return () => { active = false; };
  }, [photoIds?.join(",")]);

  const handleFile = async (e) => {
    const files = Array.from(e.target.files);
    const remaining = 3 - (photoIds || []).length;
    const toProcess = files.slice(0, remaining);
    for (const file of toProcess) {
      const compressed = await compressImage(file);
      const thumb = await compressThumb(compressed);
      const id = genId("photo");
      await savePhoto({ id, roastId, data: compressed, thumb, createdAt: nowISO() });
      const newIds = [...(photoIds || []), id];
      onPhotosChange(newIds);
    }
    e.target.value = "";
  };

  const removePhoto = async (id) => {
    await deletePhoto(id);
    onPhotosChange((photoIds || []).filter(i => i !== id));
  };

  return (
    <div>
      <div className="flex gap-2 flex-wrap mb-2">
        {photos.map(p => p && (
          <div key={p.id} style={{ position: "relative" }}>
            <img src={p.thumb || p.data} alt="" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 8, border: "2px solid #3b2a1a" }} />
            <button type="button" onClick={() => removePhoto(p.id)}
              style={{
                position: "absolute", top: -6, right: -6,
                background: "#ef4444", color: "#fff", border: "none",
                borderRadius: "50%", width: 20, height: 20,
                fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
              }}>×</button>
          </div>
        ))}
        {(photoIds || []).length < 3 && (
          <button type="button"
            onClick={() => fileRef.current?.click()}
            style={{
              width: 80, height: 80, borderRadius: 8, border: "2px dashed #3b2a1a",
              background: "#1c1008", color: "#a37752", fontSize: 28, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>+</button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" capture="environment"
        multiple style={{ display: "none" }} onChange={handleFile} />
    </div>
  );
}

// ===== Timer display =====
function TimerDisplay({ seconds }) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return (
    <div style={{
      fontFamily: "monospace",
      fontSize: "clamp(56px, 18vw, 96px)",
      fontWeight: 800,
      color: "#f5e6c8",
      letterSpacing: "0.05em",
      lineHeight: 1,
      textShadow: "0 0 40px rgba(217,119,6,0.4)",
    }}>
      {String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
    </div>
  );
}

// ===== SCREENS =====

// --- Home ---
function HomeScreen({ onNav, logs }) {
  const recent = [...logs].sort((a, b) => new Date(b.roastDateTime) - new Date(a.roastDateTime)).slice(0, 3);
  return (
    <div style={{ minHeight: "100vh", background: "#0d0804", paddingBottom: 32 }}>
      <div style={{
        background: "linear-gradient(135deg, #1c1008 0%, #0d0804 100%)",
        padding: "32px 20px 24px",
        borderBottom: "1px solid #3b2a1a",
        textAlign: "center",
      }}>
        <div style={{ fontSize: 36, marginBottom: 4 }}>☕</div>
        <div style={{ color: "#d97706", fontWeight: 900, fontSize: 22, letterSpacing: "0.15em" }}>ROAST LOG</div>
        <div style={{ color: "#a37752", fontSize: 12, marginTop: 2 }}>珈琲焙煎ログ</div>
      </div>

      <div style={{ padding: "24px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
        <button onClick={() => onNav("start")} style={{
          padding: "20px", borderRadius: 14, border: "none", cursor: "pointer",
          background: "linear-gradient(135deg, #d97706, #b45309)",
          color: "#fff", fontWeight: 900, fontSize: 20,
          boxShadow: "0 4px 24px rgba(217,119,6,0.4)",
          letterSpacing: "0.05em",
        }}>🔥 新規焙煎を開始</button>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {[
            { label: "📋 焙煎ログ一覧", nav: "list" },
            { label: "🫘 豆マスタ", nav: "beans" },
            { label: "📊 CSV出力", action: "csv" },
            { label: "💾 バックアップ", nav: "backup" },
          ].map(btn => (
            <button key={btn.label}
              onClick={() => btn.nav ? onNav(btn.nav) : onNav(btn.action)}
              style={{
                padding: "16px 10px", borderRadius: 12,
                background: "#1c1008", border: "1px solid #3b2a1a",
                color: "#f5e6c8", fontWeight: 700, fontSize: 14, cursor: "pointer",
              }}>{btn.label}</button>
          ))}
        </div>

        {recent.length > 0 && (
          <Card>
            <SectionTitle>最近の焙煎</SectionTitle>
            {recent.map(l => (
              <div key={l.id} style={{ padding: "8px 0", borderBottom: "1px solid #3b2a1a", fontSize: 13 }}>
                <div style={{ color: "#f5e6c8", fontWeight: 700 }}>{l.beanName}</div>
                <div style={{ color: "#a37752" }}>{fmtDate(l.roastDateTime)}　評価: <span style={{ color: ratingColor(l.rating) }}>{l.rating || "-"}</span>/10</div>
              </div>
            ))}
          </Card>
        )}

        <div style={{ textAlign: "center", color: "#3b2a1a", fontSize: 11, marginTop: 8 }}>
          {logs.length}件のログ
        </div>
      </div>
    </div>
  );
}

// --- Start Screen ---
function StartScreen({ onNav, onStart, logs, beans, onAddBean }) {
  const [form, setForm] = useState({
    roastDateTime: nowISO().slice(0, 16),
    beanName: "",
    inputWeight: "",
    targetRoastLevel: "中煎り",
    roastMemo: "",
  });

  const set = (k) => (v) => setForm(f => ({ ...f, [k]: v }));

  const roastLevels = ["浅煎り", "中浅煎り", "中煎り", "中深煎り", "深煎り"].map(v => ({ value: v, label: v }));

  const handleStart = () => {
    if (!form.beanName) { alert("豆名を入力してください"); return; }
    const id = genId("roast");
    const log = {
      id,
      roastDateTime: form.roastDateTime || nowISO(),
      beanName: form.beanName,
      inputWeight: Number(form.inputWeight) || null,
      targetRoastLevel: form.targetRoastLevel,
      roastMemo: form.roastMemo,
      startTimestamp: Date.now(),
      photoIds: [],
    };
    onStart(log);
  };

  return (
    <div style={{ background: "#0d0804", minHeight: "100vh" }}>
      <TopBar title="新規焙煎を開始" onBack={() => onNav("home")} />
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
        <Card>
          <SectionTitle>焙煎情報</SectionTitle>
          <div className="flex flex-col gap-3">
            <TextInput label="焙煎日時" type="datetime-local" value={form.roastDateTime} onChange={set("roastDateTime")} />
            <BeanSelector value={form.beanName} onChange={set("beanName")} logs={logs} beans={beans} onAddBean={onAddBean} />
            <TextInput label="投入量 (g)" type="number" value={form.inputWeight} onChange={set("inputWeight")} placeholder="例：200" />
            <SelectInput label="目標焙煎度" value={form.targetRoastLevel} onChange={set("targetRoastLevel")} options={roastLevels} />
            <TextArea label="メモ" value={form.roastMemo} onChange={set("roastMemo")} placeholder="今回の焙煎メモ..." rows={2} />
          </div>
        </Card>

        <button onClick={handleStart} style={{
          padding: "18px", borderRadius: 12, border: "none", cursor: "pointer",
          background: "linear-gradient(135deg, #d97706, #b45309)",
          color: "#fff", fontWeight: 900, fontSize: 20,
          boxShadow: "0 4px 24px rgba(217,119,6,0.4)",
        }}>🔥 焙煎開始！</button>
      </div>
    </div>
  );
}

// --- Roasting Timer Screen ---
function RoastingScreen({ log, onFinish, onNav }) {
  const [elapsed, setElapsed] = useState(0);
  const [firstCrackSeconds, setFirstCrackSeconds] = useState(null);
  const [firstCrackTemp, setFirstCrackTemp] = useState("");
  const [finishSeconds, setFinishSeconds] = useState(null);
  const [finishTemp, setFinishTemp] = useState("");
  const [roastMemo, setRoastMemo] = useState(log.roastMemo || "");
  const [phase, setPhase] = useState("roasting"); // roasting | done
  const intervalRef = useRef(null);
  const startRef = useRef(log.startTimestamp || Date.now());

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, []);

  const handleFirstCrack = () => {
    if (firstCrackSeconds == null) {
      setFirstCrackSeconds(elapsed);
    }
  };

  const handleFinish = () => {
    if (finishSeconds != null) return;
    clearInterval(intervalRef.current);
    const fs = elapsed;
    setFinishSeconds(fs);
    setPhase("done");
    const devSec = firstCrackSeconds != null ? fs - firstCrackSeconds : null;
    const devRatio = (firstCrackSeconds != null && fs > 0) ? devSec / fs : null;
    onFinish({
      ...log,
      firstCrackSeconds: firstCrackSeconds ?? null,
      firstCrackTemp: firstCrackTemp ? Number(firstCrackTemp) : null,
      finishSeconds: fs,
      finishTemp: finishTemp ? Number(finishTemp) : null,
      developmentSeconds: devSec,
      developmentRatio: devRatio,
      roastMemo,
    });
  };

  const devSec = firstCrackSeconds != null ? elapsed - firstCrackSeconds : null;
  const devRatio = (firstCrackSeconds != null && elapsed > 0) ? devSec / elapsed : null;

  return (
    <div style={{ background: "#0d0804", minHeight: "100vh" }}>
      <TopBar title={`焙煎中：${log.beanName}`} />
      <div style={{ padding: 16 }}>
        {/* Timer */}
        <div style={{
          textAlign: "center", padding: "24px 0 16px",
          borderBottom: "1px solid #3b2a1a", marginBottom: 16,
        }}>
          <div style={{ color: "#a37752", fontSize: 12, marginBottom: 4 }}>経過時間</div>
          <TimerDisplay seconds={elapsed} />
          {firstCrackSeconds != null && (
            <div style={{ color: "#d97706", marginTop: 8, fontSize: 14, fontWeight: 700 }}>
              1ハゼ：{fmtTime(firstCrackSeconds)} |
              デベロップ：{fmtTime(Math.max(0, elapsed - firstCrackSeconds))} ({devRatio != null ? fmtRatio(devRatio) : "-"})
            </div>
          )}
        </div>

        {/* Big buttons */}
        <div className="flex flex-col gap-3 mb-4">
          <button
            onClick={handleFirstCrack}
            disabled={firstCrackSeconds != null}
            style={{
              padding: "20px", borderRadius: 12, border: "none", cursor: firstCrackSeconds != null ? "default" : "pointer",
              background: firstCrackSeconds != null ? "#1c1008" : "linear-gradient(135deg, #b45309, #92400e)",
              color: firstCrackSeconds != null ? "#d97706" : "#fff",
              fontWeight: 800, fontSize: 18,
              border: "2px solid " + (firstCrackSeconds != null ? "#d97706" : "transparent"),
              transition: "all 0.2s",
            }}>
            {firstCrackSeconds != null ? `✅ 1ハゼ ${fmtTime(firstCrackSeconds)}` : "🫘 1ハゼ開始"}
          </button>

          {firstCrackSeconds != null && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <TextInput label="1ハゼ温度 (℃)" type="number" value={firstCrackTemp} onChange={setFirstCrackTemp} placeholder="例：214" />
            </div>
          )}

          <button
            onClick={handleFinish}
            disabled={phase === "done"}
            style={{
              padding: "20px", borderRadius: 12, border: "none",
              cursor: phase === "done" ? "default" : "pointer",
              background: phase === "done" ? "#1c1008" : "linear-gradient(135deg, #d97706, #b45309)",
              color: phase === "done" ? "#22c55e" : "#fff",
              fontWeight: 800, fontSize: 18,
              border: "2px solid " + (phase === "done" ? "#22c55e" : "transparent"),
              boxShadow: phase === "done" ? "none" : "0 4px 24px rgba(217,119,6,0.4)",
              transition: "all 0.2s",
            }}>
            {phase === "done" ? `✅ 完了 ${fmtTime(finishSeconds)}` : "🔔 焙煎完了"}
          </button>

          {phase === "done" && (
            <TextInput label="焙煎完了温度 (℃)" type="number" value={finishTemp} onChange={setFinishTemp} placeholder="例：217" />
          )}
        </div>

        <Card>
          <SectionTitle>メモ</SectionTitle>
          <TextArea value={roastMemo} onChange={setRoastMemo} placeholder="焙煎中メモ..." rows={3} />
        </Card>

        {phase === "done" && (
          <button
            onClick={() => onNav("eval")}
            style={{
              width: "100%", padding: "16px", borderRadius: 12, border: "none", cursor: "pointer",
              background: "#22c55e", color: "#fff", fontWeight: 800, fontSize: 18, marginTop: 8,
            }}>→ 評価入力へ</button>
        )}
      </div>
    </div>
  );
}

// --- Evaluation Screen ---
function EvalScreen({ log, onSave, onNav }) {
  const [form, setForm] = useState({
    finishTemp: log.finishTemp || "",
    appearanceMemo: "",
    chaffScore: 0,
    unevennessScore: 0,
    expansionScore: 0,
    defectMemo: "",
    acidity: 0,
    sweetness: 0,
    body: 0,
    offFlavor: 0,
    rating: 0,
    tasteMemo: "",
    photoIds: log.photoIds || [],
  });

  const set = (k) => (v) => setForm(f => ({ ...f, [k]: v }));

  const totalScore = (form.acidity + form.sweetness + form.body) - form.offFlavor;

  const handleSave = () => {
    const completed = {
      ...log,
      finishTemp: form.finishTemp ? Number(form.finishTemp) : log.finishTemp,
      appearanceMemo: form.appearanceMemo,
      chaffScore: form.chaffScore,
      unevennessScore: form.unevennessScore,
      expansionScore: form.expansionScore,
      defectMemo: form.defectMemo,
      acidity: form.acidity,
      sweetness: form.sweetness,
      body: form.body,
      offFlavor: form.offFlavor,
      totalScore,
      rating: form.rating,
      tasteMemo: form.tasteMemo,
      photoIds: form.photoIds,
    };
    onSave(completed);
  };

  return (
    <div style={{ background: "#0d0804", minHeight: "100vh" }}>
      <TopBar title="焙煎後評価" onBack={() => onNav("home")} />
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>

        {/* Summary */}
        <Card>
          <SectionTitle>焙煎結果</SectionTitle>
          <div style={{ fontSize: 14, color: "#a37752", lineHeight: 2 }}>
            <div>豆：<span style={{ color: "#f5e6c8" }}>{log.beanName}</span></div>
            <div>1ハゼ：<span style={{ color: "#f5e6c8" }}>{fmtTime(log.firstCrackSeconds)}</span> / 完了：<span style={{ color: "#f5e6c8" }}>{fmtTime(log.finishSeconds)}</span></div>
            <div>デベロップ比：<span style={{ color: "#d97706", fontWeight: 700 }}>{fmtRatio(log.developmentRatio)}</span></div>
          </div>
        </Card>

        {/* Photos */}
        <Card>
          <SectionTitle>外観写真</SectionTitle>
          <PhotoManager photoIds={form.photoIds} onPhotosChange={set("photoIds")} roastId={log.id} />
        </Card>

        {/* Appearance */}
        <Card>
          <SectionTitle>外観評価</SectionTitle>
          <div className="flex flex-col gap-3">
            <TextArea label="外観メモ" value={form.appearanceMemo} onChange={set("appearanceMemo")} placeholder="色むら、膨らみ状況など..." rows={2} />
            <ScoreInput label="チャフ残り" value={form.chaffScore} onChange={set("chaffScore")} />
            <ScoreInput label="焼きムラ" value={form.unevennessScore} onChange={set("unevennessScore")} />
            <ScoreInput label="膨らみ" value={form.expansionScore} onChange={set("expansionScore")} />
            <TextInput label="欠点豆メモ" value={form.defectMemo} onChange={set("defectMemo")} placeholder="欠点豆の状況..." />
          </div>
        </Card>

        {/* Taste */}
        <Card>
          <SectionTitle>味評価（試飲後に入力）</SectionTitle>
          <div className="flex flex-col gap-3">
            <ScoreInput label="酸味" value={form.acidity} onChange={set("acidity")} />
            <ScoreInput label="甘味" value={form.sweetness} onChange={set("sweetness")} />
            <ScoreInput label="ボディ" value={form.body} onChange={set("body")} />
            <ScoreInput label="雑味" value={form.offFlavor} onChange={set("offFlavor")} />
            <div style={{ color: "#a37752", fontSize: 13 }}>
              総合点（補助）：<span style={{ color: "#d97706", fontWeight: 700, fontSize: 18 }}>{totalScore}</span>
            </div>
            <div>
              <label style={{ color: "#a37752", fontSize: 13, fontWeight: 600, display: "block", marginBottom: 8 }}>総合評価 (1-10)</label>
              <RatingInput value={form.rating} onChange={set("rating")} />
              {form.rating > 0 && (
                <div style={{ marginTop: 6, color: ratingColor(form.rating), fontWeight: 700, fontSize: 20 }}>
                  {form.rating}/10
                </div>
              )}
            </div>
            <TextArea label="味メモ" value={form.tasteMemo} onChange={set("tasteMemo")} placeholder="風味の印象、次回への改善メモ..." rows={3} />
          </div>
        </Card>

        <button onClick={handleSave} style={{
          padding: "16px", borderRadius: 12, border: "none", cursor: "pointer",
          background: "linear-gradient(135deg, #d97706, #b45309)",
          color: "#fff", fontWeight: 900, fontSize: 18,
          boxShadow: "0 4px 24px rgba(217,119,6,0.4)",
        }}>💾 保存する</button>
      </div>
    </div>
  );
}

// --- Log List Screen ---
function LogListScreen({ logs, onNav, onSelectLog }) {
  const [sort, setSort] = useState("date");
  const [filterBean, setFilterBean] = useState("");
  const [filterLowRating, setFilterLowRating] = useState(false);
  const [filterHasPhoto, setFilterHasPhoto] = useState(false);
  const [thumbs, setThumbs] = useState({});

  useEffect(() => {
    const ids = logs.flatMap(l => l.photoIds || []);
    Promise.all(ids.map(id => getPhoto(id))).then(ps => {
      const map = {};
      ps.filter(Boolean).forEach(p => { map[p.id] = p.thumb || p.data; });
      setThumbs(map);
    });
  }, [logs.length]);

  const beanNames = [...new Set(logs.map(l => l.beanName).filter(Boolean))].sort();

  let filtered = [...logs];
  if (filterBean) filtered = filtered.filter(l => l.beanName === filterBean);
  if (filterLowRating) filtered = filtered.filter(l => l.rating && l.rating <= 3);
  if (filterHasPhoto) filtered = filtered.filter(l => (l.photoIds || []).length > 0);

  if (sort === "date") filtered.sort((a, b) => new Date(b.roastDateTime) - new Date(a.roastDateTime));
  else filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));

  return (
    <div style={{ background: "#0d0804", minHeight: "100vh" }}>
      <TopBar title="焙煎ログ一覧" onBack={() => onNav("home")} />
      <div style={{ padding: 12 }}>
        {/* Filters */}
        <div style={{ marginBottom: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
          <select value={filterBean} onChange={e => setFilterBean(e.target.value)}
            style={{ ...inputStyle, flex: "1 1 140px", fontSize: 13 }}>
            <option value="">全ての豆</option>
            {beanNames.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <div style={{ display: "flex", gap: 6 }}>
            {[
              { label: "日付順", val: "date" },
              { label: "評価順", val: "rating" },
            ].map(s => (
              <button key={s.val} type="button" onClick={() => setSort(s.val)}
                style={{
                  padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700,
                  background: sort === s.val ? "#d97706" : "#1c1008",
                  color: sort === s.val ? "#fff" : "#a37752",
                  border: "1px solid #3b2a1a", cursor: "pointer",
                }}>{s.label}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {[
              { label: "低評価", state: filterLowRating, set: setFilterLowRating },
              { label: "写真あり", state: filterHasPhoto, set: setFilterHasPhoto },
            ].map(f => (
              <button key={f.label} type="button" onClick={() => f.set(!f.state)}
                style={{
                  padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700,
                  background: f.state ? "#b45309" : "#1c1008",
                  color: f.state ? "#fff" : "#a37752",
                  border: "1px solid #3b2a1a", cursor: "pointer",
                }}>{f.label}</button>
            ))}
          </div>
        </div>

        {filtered.length === 0 && (
          <div style={{ textAlign: "center", color: "#666", padding: "40px 0" }}>ログがありません</div>
        )}

        {filtered.map(l => {
          const firstPhoto = (l.photoIds || [])[0];
          const thumb = firstPhoto ? thumbs[firstPhoto] : null;
          return (
            <div key={l.id}
              onClick={() => { onSelectLog(l); onNav("detail"); }}
              style={{
                background: "#1c1008", border: "1px solid #3b2a1a", borderRadius: 12,
                padding: "12px", marginBottom: 8, cursor: "pointer", display: "flex", gap: 12,
              }}>
              {thumb ? (
                <img src={thumb} alt="" style={{ width: 60, height: 60, borderRadius: 8, objectFit: "cover", flexShrink: 0 }} />
              ) : (
                <div style={{ width: 60, height: 60, borderRadius: 8, background: "#0d0804", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>☕</div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: "#f5e6c8", fontWeight: 700, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.beanName}</div>
                <div style={{ color: "#a37752", fontSize: 12, marginTop: 2 }}>{fmtDate(l.roastDateTime)}</div>
                <div style={{ display: "flex", gap: 10, marginTop: 4, fontSize: 12 }}>
                  <span style={{ color: "#a37752" }}>完了：{fmtTime(l.finishSeconds)}</span>
                  <span style={{ color: "#a37752" }}>Dev：{fmtRatio(l.developmentRatio)}</span>
                  {l.rating && (
                    <span style={{ color: ratingColor(l.rating), fontWeight: 700 }}>★{l.rating}/10</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --- Log Detail Screen ---
function LogDetailScreen({ log, onNav, onEdit }) {
  const [photos, setPhotos] = useState([]);

  useEffect(() => {
    if (!log) return;
    Promise.all((log.photoIds || []).map(id => getPhoto(id))).then(ps => setPhotos(ps.filter(Boolean)));
  }, [log?.id]);

  if (!log) return null;

  const Row = ({ label, value }) => value != null && value !== "" && value !== "-" ? (
    <div style={{ display: "flex", gap: 8, padding: "6px 0", borderBottom: "1px solid #1c1008", fontSize: 14 }}>
      <span style={{ color: "#a37752", minWidth: 120, flexShrink: 0 }}>{label}</span>
      <span style={{ color: "#f5e6c8", fontWeight: 600 }}>{value}</span>
    </div>
  ) : null;

  return (
    <div style={{ background: "#0d0804", minHeight: "100vh" }}>
      <TopBar title="焙煎ログ詳細" onBack={() => onNav("list")} />
      <div style={{ padding: 16 }}>
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ color: "#d97706", fontWeight: 800, fontSize: 16 }}>{log.beanName}</div>
            <button onClick={() => onEdit(log)} style={{
              padding: "6px 14px", borderRadius: 8, background: "#3b2a1a",
              color: "#d97706", border: "1px solid #d97706", cursor: "pointer", fontSize: 13, fontWeight: 700,
            }}>編集</button>
          </div>
          <Row label="焙煎日時" value={fmtDate(log.roastDateTime)} />
          <Row label="投入量" value={log.inputWeight ? `${log.inputWeight}g` : null} />
          <Row label="目標焙煎度" value={log.targetRoastLevel} />
        </Card>

        <Card>
          <SectionTitle>焙煎データ</SectionTitle>
          <Row label="1ハゼ開始" value={fmtTime(log.firstCrackSeconds)} />
          <Row label="1ハゼ温度" value={log.firstCrackTemp ? `${log.firstCrackTemp}℃` : null} />
          <Row label="焙煎完了" value={fmtTime(log.finishSeconds)} />
          <Row label="焙煎完了温度" value={log.finishTemp ? `${log.finishTemp}℃` : null} />
          <Row label="デベロップ時間" value={fmtTime(log.developmentSeconds)} />
          <Row label="デベロップ比" value={fmtRatio(log.developmentRatio)} />
          {log.roastMemo && <div style={{ marginTop: 8, color: "#a37752", fontSize: 13 }}>{log.roastMemo}</div>}
        </Card>

        {photos.length > 0 && (
          <Card>
            <SectionTitle>外観写真</SectionTitle>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {photos.map(p => (
                <img key={p.id} src={p.data} alt="" style={{ width: "calc(33% - 6px)", aspectRatio: "1", objectFit: "cover", borderRadius: 8 }} />
              ))}
            </div>
          </Card>
        )}

        <Card>
          <SectionTitle>外観評価</SectionTitle>
          <Row label="外観メモ" value={log.appearanceMemo} />
          <Row label="チャフ残り" value={log.chaffScore ? `${log.chaffScore}/5` : null} />
          <Row label="焼きムラ" value={log.unevennessScore ? `${log.unevennessScore}/5` : null} />
          <Row label="膨らみ" value={log.expansionScore ? `${log.expansionScore}/5` : null} />
        </Card>

        <Card>
          <SectionTitle>味評価</SectionTitle>
          <Row label="酸味" value={log.acidity ? `${log.acidity}/5` : null} />
          <Row label="甘味" value={log.sweetness ? `${log.sweetness}/5` : null} />
          <Row label="ボディ" value={log.body ? `${log.body}/5` : null} />
          <Row label="雑味" value={log.offFlavor ? `${log.offFlavor}/5` : null} />
          <Row label="総合点" value={log.totalScore} />
          {log.rating && (
            <div style={{ padding: "8px 0", display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ color: "#a37752", minWidth: 120, fontSize: 14 }}>評価値</span>
              <span style={{ color: ratingColor(log.rating), fontWeight: 900, fontSize: 28 }}>{log.rating}/10</span>
            </div>
          )}
          {log.tasteMemo && <div style={{ marginTop: 8, color: "#f5e6c8", fontSize: 14 }}>{log.tasteMemo}</div>}
        </Card>
      </div>
    </div>
  );
}

// --- Bean Master Screen ---
function BeanMasterScreen({ logs, beans, onNav, onSaveBeans }) {
  const [selected, setSelected] = useState(null);
  const [editForm, setEditForm] = useState(null);

  const beanNames = [...new Set([
    ...beans.map(b => b.beanName),
    ...logs.map(l => l.beanName).filter(Boolean),
  ])];

  const getBeanData = (name) => beans.find(b => b.beanName === name) || { beanName: name };
  const getBeanLogs = (name) => logs.filter(l => l.beanName === name).sort((a, b) => new Date(b.roastDateTime) - new Date(a.roastDateTime));

  const saveBean = (form) => {
    const existing = beans.findIndex(b => b.beanName === form.beanName);
    let newBeans;
    if (existing >= 0) {
      newBeans = beans.map((b, i) => i === existing ? form : b);
    } else {
      newBeans = [...beans, { ...form, id: genId("bean") }];
    }
    onSaveBeans(newBeans);
    setEditForm(null);
  };

  if (editForm) {
    const set = (k) => (v) => setEditForm(f => ({ ...f, [k]: v }));
    return (
      <div style={{ background: "#0d0804", minHeight: "100vh" }}>
        <TopBar title="豆情報編集" onBack={() => setEditForm(null)} />
        <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <Card>
            <div className="flex flex-col gap-3">
              <TextInput label="豆名" value={editForm.beanName} onChange={() => {}} />
              <TextInput label="原産国" value={editForm.country} onChange={set("country")} />
              <TextInput label="エリア" value={editForm.area} onChange={set("area")} />
              <TextInput label="農園・組合名" value={editForm.farm} onChange={set("farm")} />
              <TextInput label="精製方法" value={editForm.process} onChange={set("process")} />
              <TextInput label="規格" value={editForm.grade} onChange={set("grade")} />
              <TextArea label="カップノート" value={editForm.cupNotes} onChange={set("cupNotes")} rows={2} />
              <TextArea label="焙煎指針" value={editForm.roastGuideline} onChange={set("roastGuideline")} rows={2} />
              <TextArea label="メモ" value={editForm.memo} onChange={set("memo")} rows={2} />
            </div>
          </Card>
          <button onClick={() => saveBean(editForm)} style={{
            padding: "14px", borderRadius: 12, border: "none", cursor: "pointer",
            background: "#d97706", color: "#fff", fontWeight: 700, fontSize: 16,
          }}>保存</button>
        </div>
      </div>
    );
  }

  if (selected) {
    const data = getBeanData(selected);
    const bLogs = getBeanLogs(selected);
    const avgRating = bLogs.filter(l => l.rating).length > 0
      ? (bLogs.filter(l => l.rating).reduce((s, l) => s + l.rating, 0) / bLogs.filter(l => l.rating).length).toFixed(1)
      : "-";
    const maxRating = bLogs.filter(l => l.rating).length > 0
      ? Math.max(...bLogs.filter(l => l.rating).map(l => l.rating))
      : "-";

    return (
      <div style={{ background: "#0d0804", minHeight: "100vh" }}>
        <TopBar title={selected} onBack={() => setSelected(null)} />
        <div style={{ padding: 16 }}>
          <Card>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <SectionTitle>豆情報</SectionTitle>
              <button onClick={() => setEditForm(data)} style={{
                padding: "4px 12px", borderRadius: 6, background: "#3b2a1a",
                color: "#d97706", border: "1px solid #d97706", cursor: "pointer", fontSize: 12,
              }}>編集</button>
            </div>
            {data.country && <div style={{ fontSize: 13, color: "#a37752" }}>原産国：<span style={{ color: "#f5e6c8" }}>{data.country}</span></div>}
            {data.area && <div style={{ fontSize: 13, color: "#a37752" }}>エリア：<span style={{ color: "#f5e6c8" }}>{data.area}</span></div>}
            {data.process && <div style={{ fontSize: 13, color: "#a37752" }}>精製：<span style={{ color: "#f5e6c8" }}>{data.process}</span></div>}
            {data.cupNotes && <div style={{ fontSize: 13, color: "#a37752", marginTop: 6 }}>カップノート：<span style={{ color: "#f5e6c8" }}>{data.cupNotes}</span></div>}
            {data.roastGuideline && <div style={{ fontSize: 13, color: "#a37752", marginTop: 4 }}>焙煎指針：<span style={{ color: "#f5e6c8" }}>{data.roastGuideline}</span></div>}
          </Card>
          <Card>
            <SectionTitle>焙煎統計</SectionTitle>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, textAlign: "center" }}>
              {[["焙煎回数", bLogs.length + "回"], ["平均評価", avgRating], ["最高評価", maxRating]].map(([l, v]) => (
                <div key={l} style={{ background: "#0d0804", borderRadius: 8, padding: "8px 4px" }}>
                  <div style={{ color: "#a37752", fontSize: 11 }}>{l}</div>
                  <div style={{ color: "#d97706", fontWeight: 800, fontSize: 18 }}>{v}</div>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <SectionTitle>焙煎履歴</SectionTitle>
            {bLogs.map(l => (
              <div key={l.id} style={{ padding: "8px 0", borderBottom: "1px solid #1c1008", fontSize: 13 }}>
                <div style={{ color: "#f5e6c8" }}>{fmtDate(l.roastDateTime)}</div>
                <div style={{ color: "#a37752" }}>完了：{fmtTime(l.finishSeconds)} / Dev：{fmtRatio(l.developmentRatio)} / 評価：<span style={{ color: ratingColor(l.rating) }}>{l.rating || "-"}</span></div>
              </div>
            ))}
            {bLogs.length === 0 && <div style={{ color: "#666", fontSize: 13 }}>焙煎履歴なし</div>}
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "#0d0804", minHeight: "100vh" }}>
      <TopBar title="豆マスタ" onBack={() => onNav("home")} />
      <div style={{ padding: 16 }}>
        {beanNames.length === 0 && (
          <div style={{ textAlign: "center", color: "#666", padding: "40px 0" }}>豆が登録されていません</div>
        )}
        {beanNames.map(name => {
          const bLogs = getBeanLogs(name);
          const last = bLogs[0];
          return (
            <div key={name}
              onClick={() => setSelected(name)}
              style={{
                background: "#1c1008", border: "1px solid #3b2a1a", borderRadius: 12,
                padding: "14px", marginBottom: 8, cursor: "pointer",
              }}>
              <div style={{ color: "#f5e6c8", fontWeight: 700, fontSize: 15 }}>{name}</div>
              <div style={{ color: "#a37752", fontSize: 12, marginTop: 4 }}>
                焙煎{bLogs.length}回 / 最終：{last ? fmtDate(last.roastDateTime) : "-"}
                {last?.rating && <span style={{ color: ratingColor(last.rating), marginLeft: 8, fontWeight: 700 }}>★{last.rating}/10</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --- Backup Screen ---
function BackupScreen({ logs, beans, setLogs, setBeans, onNav }) {
  const fileRef = useRef();
  const [msg, setMsg] = useState("");

  return (
    <div style={{ background: "#0d0804", minHeight: "100vh" }}>
      <TopBar title="バックアップ" onBack={() => onNav("home")} />
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        <Card>
          <SectionTitle>エクスポート</SectionTitle>
          <div className="flex flex-col gap-3">
            <button onClick={() => exportCSV(logs)} style={{
              padding: "14px", borderRadius: 10, border: "none", cursor: "pointer",
              background: "#1c4532", color: "#4ade80", fontWeight: 700, fontSize: 15,
              border: "1px solid #166534",
            }}>📊 CSVエクスポート</button>
            <button onClick={async () => { await exportBackup(logs, beans); setMsg("バックアップを保存しました"); }} style={{
              padding: "14px", borderRadius: 10, border: "none", cursor: "pointer",
              background: "#1e3a5f", color: "#60a5fa", fontWeight: 700, fontSize: 15,
              border: "1px solid #1d4ed8",
            }}>💾 JSONバックアップ（画像含む）</button>
          </div>
        </Card>
        <Card>
          <SectionTitle>インポート</SectionTitle>
          <button onClick={() => fileRef.current?.click()} style={{
            padding: "14px", borderRadius: 10, border: "none", cursor: "pointer",
            background: "#3b2a1a", color: "#d97706", fontWeight: 700, fontSize: 15,
            border: "1px solid #d97706", width: "100%",
          }}>📂 JSONからインポート</button>
          <input ref={fileRef} type="file" accept=".json" style={{ display: "none" }}
            onChange={async (e) => {
              if (!e.target.files[0]) return;
              if (!window.confirm("現在のデータを上書きしますか？")) return;
              try {
                await importBackup(e.target.files[0], setLogs, setBeans);
                setMsg("インポートが完了しました");
              } catch { setMsg("インポートに失敗しました"); }
              e.target.value = "";
            }} />
          <div style={{ color: "#ef4444", fontSize: 12, marginTop: 8 }}>⚠️ インポートすると現在のデータが上書きされます</div>
        </Card>
        {msg && <div style={{ background: "#1c4532", border: "1px solid #166534", borderRadius: 8, padding: 12, color: "#4ade80", fontSize: 14 }}>{msg}</div>}
        <Card>
          <SectionTitle>データ状況</SectionTitle>
          <div style={{ color: "#a37752", fontSize: 14 }}>
            <div>焙煎ログ：{logs.length}件</div>
            <div>豆マスタ：{beans.length}件</div>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ===== Edit log screen =====
function EditLogScreen({ log, onSave, onNav }) {
  const [form, setForm] = useState({ ...log });
  const set = (k) => (v) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = () => {
    const dev = form.firstCrackSeconds != null && form.finishSeconds != null
      ? form.finishSeconds - form.firstCrackSeconds : form.developmentSeconds;
    const ratio = (dev != null && form.finishSeconds > 0) ? dev / form.finishSeconds : form.developmentRatio;
    onSave({ ...form, developmentSeconds: dev, developmentRatio: ratio, totalScore: (form.acidity || 0) + (form.sweetness || 0) + (form.body || 0) - (form.offFlavor || 0) });
  };

  const roastLevels = ["浅煎り", "中浅煎り", "中煎り", "中深煎り", "深煎り"].map(v => ({ value: v, label: v }));

  return (
    <div style={{ background: "#0d0804", minHeight: "100vh" }}>
      <TopBar title="ログ編集" onBack={() => onNav("detail")} />
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        <Card>
          <SectionTitle>基本情報</SectionTitle>
          <div className="flex flex-col gap-3">
            <TextInput label="豆名" value={form.beanName} onChange={set("beanName")} />
            <TextInput label="焙煎日時" type="datetime-local" value={(form.roastDateTime || "").slice(0,16)} onChange={v => set("roastDateTime")(v + ":00+09:00")} />
            <TextInput label="投入量 (g)" type="number" value={form.inputWeight} onChange={v => set("inputWeight")(Number(v))} />
            <SelectInput label="目標焙煎度" value={form.targetRoastLevel} onChange={set("targetRoastLevel")} options={roastLevels} />
          </div>
        </Card>
        <Card>
          <SectionTitle>焙煎データ</SectionTitle>
          <div className="flex flex-col gap-3">
            <TextInput label="1ハゼ開始 (秒)" type="number" value={form.firstCrackSeconds} onChange={v => set("firstCrackSeconds")(Number(v))} />
            <TextInput label="1ハゼ温度 (℃)" type="number" value={form.firstCrackTemp} onChange={v => set("firstCrackTemp")(Number(v))} />
            <TextInput label="焙煎完了 (秒)" type="number" value={form.finishSeconds} onChange={v => set("finishSeconds")(Number(v))} />
            <TextInput label="焙煎完了温度 (℃)" type="number" value={form.finishTemp} onChange={v => set("finishTemp")(Number(v))} />
            <TextArea label="焙煎メモ" value={form.roastMemo} onChange={set("roastMemo")} rows={2} />
          </div>
        </Card>
        <Card>
          <SectionTitle>外観評価</SectionTitle>
          <div className="flex flex-col gap-3">
            <TextArea label="外観メモ" value={form.appearanceMemo} onChange={set("appearanceMemo")} rows={2} />
            <ScoreInput label="チャフ残り" value={form.chaffScore || 0} onChange={set("chaffScore")} />
            <ScoreInput label="焼きムラ" value={form.unevennessScore || 0} onChange={set("unevennessScore")} />
            <ScoreInput label="膨らみ" value={form.expansionScore || 0} onChange={set("expansionScore")} />
          </div>
        </Card>
        <Card>
          <SectionTitle>味評価</SectionTitle>
          <div className="flex flex-col gap-3">
            <ScoreInput label="酸味" value={form.acidity || 0} onChange={set("acidity")} />
            <ScoreInput label="甘味" value={form.sweetness || 0} onChange={set("sweetness")} />
            <ScoreInput label="ボディ" value={form.body || 0} onChange={set("body")} />
            <ScoreInput label="雑味" value={form.offFlavor || 0} onChange={set("offFlavor")} />
            <div>
              <label style={{ color: "#a37752", fontSize: 13, fontWeight: 600, display: "block", marginBottom: 8 }}>総合評価 (1-10)</label>
              <RatingInput value={form.rating || 0} onChange={set("rating")} />
            </div>
            <TextArea label="味メモ" value={form.tasteMemo} onChange={set("tasteMemo")} rows={3} />
          </div>
        </Card>
        <button onClick={handleSave} style={{
          padding: "16px", borderRadius: 12, border: "none", cursor: "pointer",
          background: "#d97706", color: "#fff", fontWeight: 700, fontSize: 16,
        }}>💾 保存</button>
      </div>
    </div>
  );
}

// ===== MAIN APP =====
export default function App() {
  const [logs, setLogsState] = useState(() => loadLogs());
  const [beans, setBeansState] = useState(() => loadBeans());
  const [screen, setScreen] = useState("home");
  const [currentLog, setCurrentLog] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);

  const setLogs = (l) => { setLogsState(l); saveLogs(l); };
  const setBeans = (b) => { setBeansState(b); saveBeans(b); };

  const addBean = (name) => {
    if (!beans.find(b => b.beanName === name)) {
      setBeans([...beans, { id: genId("bean"), beanName: name }]);
    }
  };

  const onNav = (s) => {
    if (s === "csv") { exportCSV(logs); return; }
    setScreen(s);
  };

  const handleStart = (log) => {
    setCurrentLog(log);
    setScreen("roasting");
  };

  const handleRoastFinish = (log) => {
    setCurrentLog(log);
    // Don't navigate yet, user clicks button
  };

  const handleEvalSave = (log) => {
    const existing = logs.findIndex(l => l.id === log.id);
    let newLogs;
    if (existing >= 0) {
      newLogs = logs.map((l, i) => i === existing ? log : l);
    } else {
      newLogs = [log, ...logs];
    }
    setLogs(newLogs);
    addBean(log.beanName);
    setSelectedLog(log);
    setScreen("detail");
  };

  const handleEditSave = (log) => {
    const newLogs = logs.map(l => l.id === log.id ? log : l);
    setLogs(newLogs);
    setSelectedLog(log);
    setScreen("detail");
  };

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", fontFamily: "'Noto Sans JP', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;600;700;900&display=swap" rel="stylesheet" />

      {screen === "home" && <HomeScreen onNav={onNav} logs={logs} />}
      {screen === "start" && <StartScreen onNav={onNav} onStart={handleStart} logs={logs} beans={beans} onAddBean={addBean} />}
      {screen === "roasting" && currentLog && (
        <RoastingScreen
          log={currentLog}
          onFinish={handleRoastFinish}
          onNav={(s) => {
            if (s === "eval") setScreen("eval");
            else setScreen(s);
          }}
        />
      )}
      {screen === "eval" && currentLog && (
        <EvalScreen log={currentLog} onSave={handleEvalSave} onNav={onNav} />
      )}
      {screen === "list" && (
        <LogListScreen logs={logs} onNav={onNav} onSelectLog={setSelectedLog} />
      )}
      {screen === "detail" && selectedLog && (
        <LogDetailScreen log={selectedLog} onNav={onNav} onEdit={(l) => { setSelectedLog(l); setScreen("edit"); }} />
      )}
      {screen === "edit" && selectedLog && (
        <EditLogScreen log={selectedLog} onSave={handleEditSave} onNav={onNav} />
      )}
      {screen === "beans" && (
        <BeanMasterScreen logs={logs} beans={beans} onNav={onNav} onSaveBeans={setBeans} />
      )}
      {screen === "backup" && (
        <BackupScreen logs={logs} beans={beans} setLogs={setLogs} setBeans={setBeans} onNav={onNav} />
      )}
    </div>
  );
}

