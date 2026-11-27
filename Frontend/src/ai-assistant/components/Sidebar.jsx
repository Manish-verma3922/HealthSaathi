import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, MessageSquare, Pencil, Phone, Search, SquarePen, Trash2, X } from "lucide-react";
import { groupByDate } from "../useChatHistory";

const HistoryItem = ({ item, active, onOpen, onRename, onDelete }) => {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);

  const save = () => {
    setEditing(false);
    if (title.trim() && title.trim() !== item.title) onRename(item.id, title.trim());
    else setTitle(item.title);
  };

  if (editing) {
    return (
      <li className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1.5">
        <input
          autoFocus
          value={title}
          maxLength={120}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") save(); if (event.key === "Escape") { setEditing(false); setTitle(item.title); } }}
          aria-label="Conversation title"
          className="min-w-0 flex-1 rounded bg-slate-900 px-2 py-1 text-sm text-white outline-none ring-1 ring-violet-400"
        />
        <button type="button" onClick={save} aria-label="Save title" className="rounded p-1 text-slate-300 hover:text-white"><Check size={15} /></button>
      </li>
    );
  }

  return (
    <li className={`group flex items-center rounded-lg ${active ? "bg-white/15" : "hover:bg-white/10"}`}>
      <button type="button" onClick={() => onOpen(item.id)} className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm text-slate-200" title={item.title}>
        {item.title}
      </button>
      <span className={`flex shrink-0 items-center pr-1 ${active ? "" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
        <button type="button" onClick={() => setEditing(true)} aria-label={`Rename ${item.title}`} className="rounded p-1.5 text-slate-400 hover:text-white"><Pencil size={14} /></button>
        <button type="button" onClick={() => onDelete(item.id)} aria-label={`Delete ${item.title}`} className="rounded p-1.5 text-slate-400 hover:text-rose-300"><Trash2 size={14} /></button>
      </span>
    </li>
  );
};

const Sidebar = ({ items, activeId, onNew, onOpen, onRename, onDelete, open, onClose, signedIn }) => {
  const [query, setQuery] = useState("");
  const filtered = query.trim() ? items.filter((item) => item.title.toLowerCase().includes(query.trim().toLowerCase())) : items;
  const groups = groupByDate(filtered);

  return (
    <>
      {open && <button type="button" aria-label="Close history" onClick={onClose} className="fixed inset-0 z-30 bg-slate-950/50 md:hidden" />}
      <aside
        aria-label="Chat history"
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-slate-950 text-white transition-transform md:static md:z-auto md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center gap-2 p-3">
          <button type="button" onClick={onNew} className="flex flex-1 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold hover:bg-white/10">
            <SquarePen size={17} /> New chat
          </button>
          <button type="button" onClick={onClose} aria-label="Close history" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 md:hidden"><X size={18} /></button>
        </div>

        <label className="mx-3 flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-300 ring-1 ring-white/10">
          <Search size={15} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search chats" aria-label="Search chats" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-500" />
        </label>

        <nav className="mt-3 flex-1 overflow-y-auto px-2 pb-3">
          {groups.length === 0 && (
            <p className="flex items-center gap-2 px-3 py-6 text-sm text-slate-500"><MessageSquare size={15} /> {query ? "No matching chats" : "Your chats will appear here"}</p>
          )}
          {groups.map(([label, list]) => (
            <section key={label} className="mb-3">
              <h3 className="px-3 pb-1 pt-2 text-xs font-semibold text-slate-500">{label}</h3>
              <ul className="space-y-0.5">
                {list.map((item) => (
                  <HistoryItem key={item.id} item={item} active={item.id === activeId} onOpen={onOpen} onRename={onRename} onDelete={onDelete} />
                ))}
              </ul>
            </section>
          ))}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-3 text-xs text-slate-400">
          <a href="tel:112" className="flex items-center gap-2 rounded-lg bg-red-600/90 px-3 py-2 font-bold text-white hover:bg-red-600"><Phone size={14} /> Emergency? Call 112</a>
          {!signedIn && (
            <p className="px-1 leading-5"><Link to="/login" className="font-semibold text-violet-300">Sign in</Link> to keep chats on every device and use your health profile.</p>
          )}
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
