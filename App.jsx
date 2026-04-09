import { useState, useEffect, useCallback, useRef } from "react";
import { PlusCircle, Trash2, TrendingUp, TrendingDown, Wallet, Target, X, RefreshCw, ArrowLeftRight, Settings, Plus, Pencil, Check } from "lucide-react";
import { db } from "./firebase.js";
import { doc, getDoc, setDoc, onSnapshot, collection } from "firebase/firestore";

// ── FIRESTORE HELPERS ────────────────────────────────────
// All shared data lives in Firestore under collection "tracker", one doc per key.
// Personal data (who is logged in) lives in localStorage (per device).
const COLL = "tracker";

async function fsGet(key) {
  try {
    const snap = await getDoc(doc(db, COLL, key));
    if (snap.exists()) return snap.data().value;
  } catch {}
  return null;
}

async function fsSet(key, value) {
  try {
    await setDoc(doc(db, COLL, key), { value });
  } catch (e) { console.error("fsSet error", e); }
}

function localGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function localSet(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

// ── DEFAULTS ─────────────────────────────────────────────
const USERS = ["Ram", "Kiru"];
const USER_COLORS = { Ram: "#c8f060", Kiru: "#f472b6" };
const USER_EMOJI  = { Ram: "👨", Kiru: "👩" };

const DEFAULT_EXPENSE_CATS = [
  { group:"Regular Expenses", items:[
    {name:"Utility Bills",icon:"💡",color:"#f59e0b"},
    {name:"Groceries",icon:"🛒",color:"#10b981"},
    {name:"Food & Drinks",icon:"🍜",color:"#f97316"},
    {name:"Entertainment",icon:"🎮",color:"#8b5cf6"},
    {name:"Sports",icon:"⚽",color:"#06b6d4"},
    {name:"Home Repairs",icon:"🔧",color:"#6b7280"},
    {name:"Health",icon:"💊",color:"#ec4899"},
    {name:"Travel",icon:"✈️",color:"#3b82f6"},
    {name:"Fuel",icon:"⛽",color:"#ef4444"},
    {name:"Car Expense",icon:"🚗",color:"#64748b"},
    {name:"Reimbursable",icon:"🔄",color:"#14b8a6"},
    {name:"Others",icon:"📦",color:"#78716c"},
  ]},
  { group:"Loans", items:[
    {name:"Housing Loan",icon:"🏠",color:"#dc2626"},
    {name:"Car Loan",icon:"🚙",color:"#b45309"},
  ]},
  { group:"Investments", items:[
    {name:"SIP",icon:"📈",color:"#16a34a"},
    {name:"Insurance",icon:"🛡️",color:"#0891b2"},
    {name:"Coin",icon:"🪙",color:"#ca8a04"},
    {name:"Zerodha",icon:"📊",color:"#7c3aed"},
  ]},
];

const DEFAULT_ACCOUNT_GROUPS = {
  Ram: [
    {group:"Cash",        items:[{name:"ICICI (Cash)",   icon:"🏦",color:"#f59e0b",type:"cash"}]},
    {group:"Credit Cards",items:[{name:"Axis CC",        icon:"💳",color:"#3b82f6",type:"credit"},
                                  {name:"HSBC CC",       icon:"💳",color:"#ef4444",type:"credit"},
                                  {name:"Scapia CC",     icon:"💳",color:"#8b5cf6",type:"credit"},
                                  {name:"ICICI CC",      icon:"💳",color:"#ec4899",type:"credit"}]},
    {group:"Investments", items:[{name:"SIP",            icon:"📈",color:"#10b981",type:"investment"},
                                  {name:"Stocks",        icon:"📊",color:"#06b6d4",type:"investment"},
                                  {name:"Coin",          icon:"🪙",color:"#ca8a04",type:"investment"}]},
    {group:"Trading",     items:[{name:"Trading Account",icon:"📉",color:"#7c3aed",type:"trading"}]},
  ],
  Kiru: [
    {group:"Cash",        items:[{name:"ICICI (Cash)",   icon:"🏦",color:"#f59e0b",type:"cash"}]},
    {group:"Credit Cards",items:[{name:"Axis CC",        icon:"💳",color:"#3b82f6",type:"credit"},
                                  {name:"ICICI CC",      icon:"💳",color:"#ec4899",type:"credit"},
                                  {name:"HDFC CC",       icon:"💳",color:"#ef4444",type:"credit"}]},
    {group:"Investments", items:[{name:"SIP",            icon:"📈",color:"#10b981",type:"investment"},
                                  {name:"Stocks",        icon:"📊",color:"#06b6d4",type:"investment"},
                                  {name:"Coin",          icon:"🪙",color:"#ca8a04",type:"investment"}]},
    {group:"Trading",     items:[{name:"Trading Account",icon:"📉",color:"#7c3aed",type:"trading"}]},
  ],
  Joint: [
    {group:"Cash",        items:[{name:"SBI (Joint)",    icon:"🏦",color:"#16a34a",type:"cash"}]},
  ],
};

const INCOME_TYPES = [
  {name:"Salary",icon:"💼",color:"#10b981"},
  {name:"Bonus",icon:"🎁",color:"#f59e0b"},
  {name:"Reimbursement",icon:"🔄",color:"#06b6d4"},
];

const CAT_ICONS = ["💡","🛒","🍜","🎮","⚽","🔧","💊","✈️","⛽","🚗","🔄","📦","🏠","🚙","📈","🛡️","🪙","📊","🎓","👶","🐾","💅","🎵","📱","🛋️","🍺","☕","🎁","💰","🏋️","🎨","🖥️","🧾","🎪","🏖️","🎯"];
const COLORS = ["#f59e0b","#10b981","#f97316","#8b5cf6","#06b6d4","#6b7280","#ec4899","#3b82f6","#ef4444","#14b8a6","#dc2626","#16a34a","#0891b2","#ca8a04","#7c3aed","#64748b","#b45309","#78716c"];
const ACC_TYPE_OPTS = [
  {type:"cash",      icon:"🏦",color:"#f59e0b",label:"Cash / Bank"},
  {type:"credit",    icon:"💳",color:"#3b82f6",label:"Credit Card"},
  {type:"investment",icon:"📈",color:"#10b981",label:"Investment"},
  {type:"trading",   icon:"📉",color:"#7c3aed",label:"Trading"},
  {type:"other",     icon:"💼",color:"#6b7280",label:"Other"},
];

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const fmt = n => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);

// ── HELPERS ──────────────────────────────────────────────
const flatAccounts = (owner, ag) => (ag[owner]||[]).flatMap(g=>g.items.map(a=>({...a,owner,key:`${owner}|${a.name}`})));
const keyLabel = key => key.includes("|") ? key.split("|")[1] : key;
const catMeta = (name, ec) => { const f=(ec||[]).flatMap(g=>g.items); return f.find(c=>c.name===name)||INCOME_TYPES.find(c=>c.name===name)||{icon:"📦",color:"#666"}; };

function calcBalance(key, transactions, ob) {
  const base=ob[key]||0;
  const inc=transactions.filter(t=>t.type==="income"&&t.account===key).reduce((s,t)=>s+t.amount,0);
  const exp=transactions.filter(t=>t.type==="expense"&&t.account===key).reduce((s,t)=>s+t.amount,0);
  const tin=transactions.filter(t=>t.type==="transfer"&&t.toAccount===key).reduce((s,t)=>s+t.amount,0);
  const tout=transactions.filter(t=>t.type==="transfer"&&t.fromAccount===key).reduce((s,t)=>s+t.amount,0);
  return base+inc-exp+tin-tout;
}

// ── APP ──────────────────────────────────────────────────
export default function App() {
  const [currentUser,  setCU]  = useState(()=>localGet("fam_who"));
  const [transactions, setTx]  = useState([]);
  const [budgets,      setBud] = useState({});
  const [openingBal,   setOB]  = useState({});
  const [expCats,      setEC]  = useState(DEFAULT_EXPENSE_CATS);
  const [accGroups,    setAG]  = useState(DEFAULT_ACCOUNT_GROUPS);
  const [tab,          setTab] = useState("dashboard");
  const [showModal,    setMod] = useState(false);
  const [filterUser,   setFU]  = useState("All");
  const [syncing,      setSyn] = useState(true);
  const [lastSync,     setLS]  = useState(null);
  const [budgetEdit,   setBE]  = useState(null);
  const [budgetVal,    setBV]  = useState("");
  const [obEdit,       setOBE] = useState(null);
  const [obVal,        setOBV] = useState("");
  const [accRename,    setAR]  = useState(null);
  const [accRenameVal, setARV] = useState("");
  const [settSection,  setSS]  = useState("categories");
  const [newCat,       setNC]  = useState({name:"",group:"Regular Expenses",newGroup:"",icon:"📦",color:"#78716c"});
  const [showNCForm,   setSNCF]= useState(false);
  const [newAcc,       setNA]  = useState({owner:"Ram",group:"Cash",newGroup:"",name:"",type:"cash"});
  const [showNAForm,   setSNAF]= useState(false);

  const mkForm = user => ({
    type:"expense", amount:"", category:DEFAULT_EXPENSE_CATS[0].items[0].name,
    incomeType:INCOME_TYPES[0].name,
    account:user?`${user}|${(DEFAULT_ACCOUNT_GROUPS[user]||[])[0]?.items?.[0]?.name||""}` : "",
    fromAccount:"", toAccount:"", note:"",
    date:new Date().toISOString().slice(0,10),
  });
  const [form, setForm] = useState(mkForm(null));

  // ── Real-time Firestore listeners ──────────────────────
  useEffect(() => {
    setSyn(true);
    const unsubs = [];
    const listen = (key, setter, def) => {
      const ref = doc(db, COLL, key);
      const unsub = onSnapshot(ref, snap => {
        if (snap.exists()) {
          try { setter(JSON.parse(snap.data().value)); } catch {}
        } else {
          setter(def);
        }
        setLS(new Date());
        setSyn(false);
      }, () => setSyn(false));
      unsubs.push(unsub);
    };
    listen("tx",   setTx,  []);
    listen("bud",  setBud, {});
    listen("ob",   setOB,  {});
    listen("cats", setEC,  DEFAULT_EXPENSE_CATS);
    listen("accs", setAG,  DEFAULT_ACCOUNT_GROUPS);
    return () => unsubs.forEach(u => u());
  }, []);

  const pickUser = name => {
    setCU(name);
    localSet("fam_who", name);
    setForm(mkForm(name));
  };

  // ── Save helpers ──
  const saveTx  = d => fsSet("tx",   JSON.stringify(d));
  const saveBud = d => fsSet("bud",  JSON.stringify(d));
  const saveOB  = d => fsSet("ob",   JSON.stringify(d));
  const saveEC  = d => fsSet("cats", JSON.stringify(d));
  const saveAG  = d => fsSet("accs", JSON.stringify(d));

  // ── Transactions ──
  const addTx = async () => {
    if(!form.amount||isNaN(form.amount)) return;
    if(form.type==="transfer"&&(!form.fromAccount||!form.toAccount||form.fromAccount===form.toAccount)) return;
    const base={id:Date.now(),amount:parseFloat(form.amount),note:form.note,date:form.date,addedBy:currentUser};
    let tx;
    if(form.type==="transfer") tx={...base,type:"transfer",fromAccount:form.fromAccount,toAccount:form.toAccount};
    else if(form.type==="income") tx={...base,type:"income",category:form.incomeType,account:form.account};
    else tx={...base,type:"expense",category:form.category,account:form.account};
    const next=[tx,...transactions];
    setTx(next); await saveTx(next);
    setMod(false); setForm(mkForm(currentUser));
  };

  const delTx = async id => {
    const next=transactions.filter(t=>t.id!==id);
    setTx(next); await saveTx(next);
  };

  // ── Categories ──
  const addCategory = async () => {
    if(!newCat.name.trim()) return;
    const groupName=newCat.group==="__new__"?newCat.newGroup.trim():newCat.group;
    if(!groupName) return;
    const item={name:newCat.name.trim(),icon:newCat.icon,color:newCat.color};
    let next=[...expCats];
    const gi=next.findIndex(g=>g.group===groupName);
    if(gi>=0) next[gi]={...next[gi],items:[...next[gi].items,item]};
    else next=[...next,{group:groupName,items:[item]}];
    setEC(next); await saveEC(next);
    setNC({name:"",group:"Regular Expenses",newGroup:"",icon:"📦",color:"#78716c"}); setSNCF(false);
  };

  const deleteCategory = async (groupName, itemName) => {
    const inUse=transactions.some(t=>t.category===itemName);
    if(inUse&&!window.confirm(`"${itemName}" has transactions. Delete anyway?`)) return;
    let next=expCats.map(g=>g.group!==groupName?g:{...g,items:g.items.filter(i=>i.name!==itemName)}).filter(g=>g.items.length>0);
    setEC(next); await saveEC(next);
  };

  // ── Accounts ──
  const addAccount = async () => {
    if(!newAcc.name.trim()) return;
    const groupName=newAcc.group==="__new__"?newAcc.newGroup.trim():newAcc.group;
    if(!groupName) return;
    const typeInfo=ACC_TYPE_OPTS.find(t=>t.type===newAcc.type)||ACC_TYPE_OPTS[0];
    const item={name:newAcc.name.trim(),icon:typeInfo.icon,color:typeInfo.color,type:newAcc.type};
    let og=[...(accGroups[newAcc.owner]||[])];
    const gi=og.findIndex(g=>g.group===groupName);
    if(gi>=0) og[gi]={...og[gi],items:[...og[gi].items,item]};
    else og=[...og,{group:groupName,items:[item]}];
    const next={...accGroups,[newAcc.owner]:og};
    setAG(next); await saveAG(next);
    setNA({owner:"Ram",group:"Cash",newGroup:"",name:"",type:"cash"}); setSNAF(false);
  };

  const deleteAccount = async (owner, groupName, accName) => {
    const key=`${owner}|${accName}`;
    const inUse=transactions.some(t=>t.account===key||t.fromAccount===key||t.toAccount===key);
    if(inUse&&!window.confirm(`"${accName}" has transactions. Delete anyway?`)) return;
    const og=(accGroups[owner]||[]).map(g=>g.group!==groupName?g:{...g,items:g.items.filter(i=>i.name!==accName)}).filter(g=>g.items.length>0);
    const next={...accGroups,[owner]:og};
    setAG(next); await saveAG(next);
  };

  const renameAccount = async (owner, groupName, oldName) => {
    const newName=accRenameVal.trim();
    if(!newName||newName===oldName){setAR(null);setARV("");return;}
    const flat=flatAccounts(owner,accGroups);
    if(flat.some(a=>a.name===newName)){alert(`"${newName}" already exists for ${owner}.`);return;}
    const oldKey=`${owner}|${oldName}`;
    const newKey=`${owner}|${newName}`;
    const og=(accGroups[owner]||[]).map(g=>g.group!==groupName?g:{...g,items:g.items.map(i=>i.name===oldName?{...i,name:newName}:i)});
    const nextAG={...accGroups,[owner]:og};
    const nextTx=transactions.map(t=>({...t,account:t.account===oldKey?newKey:t.account,fromAccount:t.fromAccount===oldKey?newKey:t.fromAccount,toAccount:t.toAccount===oldKey?newKey:t.toAccount}));
    const nextOB={...openingBal};
    if(nextOB[oldKey]!==undefined){nextOB[newKey]=nextOB[oldKey];delete nextOB[oldKey];}
    setAG(nextAG);setTx(nextTx);setOB(nextOB);
    await saveAG(nextAG);await saveTx(nextTx);await saveOB(nextOB);
    setAR(null);setARV("");
  };

  const saveBudget = async cat => {
    const v=parseFloat(budgetVal);if(isNaN(v))return;
    const next={...budgets,[cat]:v};setBud(next);await saveBud(next);setBE(null);setBV("");
  };

  const saveOpeningBal = async key => {
    const v=parseFloat(obVal);if(isNaN(v))return;
    const next={...openingBal,[key]:v};setOB(next);await saveOB(next);setOBE(null);setOBV("");
  };

  // ── Derived ──
  const ftx=filterUser==="All"?transactions:transactions.filter(t=>t.addedBy===filterUser);
  const income=ftx.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
  const expenses=ftx.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
  const balance=income-expenses;
  const spendByCat={};
  expCats.flatMap(g=>g.items).forEach(c=>{spendByCat[c.name]=ftx.filter(t=>t.type==="expense"&&t.category===c.name).reduce((s,t)=>s+t.amount,0);});
  const now=new Date();
  const monthlyData=Array.from({length:6},(_,i)=>{
    const d=new Date(now.getFullYear(),now.getMonth()-(5-i),1);
    const m=d.getMonth(),y=d.getFullYear();
    const txs=ftx.filter(t=>{const td=new Date(t.date);return td.getMonth()===m&&td.getFullYear()===y&&t.type!=="transfer";});
    return{label:MONTHS[m],income:txs.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0),expense:txs.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0)};
  });
  const maxBar=Math.max(...monthlyData.flatMap(m=>[m.income,m.expense]),1);
  const otherUser=USERS.find(u=>u!==currentUser);
  const firstMyAcc=currentUser?(flatAccounts(currentUser,accGroups)[0]?.key||""):"";

  // ── USER PICKER ──
  if(!currentUser) return (
    <div style={{fontFamily:"'DM Sans',sans-serif",background:"#0a0a0f",minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:32}}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');*{box-sizing:border-box;margin:0;padding:0;}`}</style>
      <div style={{textAlign:"center"}}>
        <div style={{fontSize:52,marginBottom:12}}>💰</div>
        <div style={{fontSize:24,fontWeight:700,color:"#e8e8f0",letterSpacing:-0.5}}>Family Expense Tracker</div>
        <div style={{fontSize:14,color:"#555",marginTop:8}}>Who's logging in?</div>
      </div>
      <div style={{display:"flex",gap:20}}>
        {USERS.map(u=>(
          <button key={u} onClick={()=>pickUser(u)}
            style={{background:"#111118",border:`2px solid ${USER_COLORS[u]}33`,borderRadius:20,padding:"28px 40px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:12,transition:"all .2s",outline:"none"}}
            onMouseEnter={e=>{e.currentTarget.style.borderColor=USER_COLORS[u];e.currentTarget.style.transform="translateY(-4px)";}}
            onMouseLeave={e=>{e.currentTarget.style.borderColor=USER_COLORS[u]+"33";e.currentTarget.style.transform="none";}}>
            <div style={{width:60,height:60,borderRadius:"50%",background:USER_COLORS[u]+"1a",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28}}>{USER_EMOJI[u]}</div>
            <div style={{color:USER_COLORS[u],fontWeight:700,fontSize:17}}>{u}</div>
          </button>
        ))}
      </div>
      <div style={{fontSize:12,color:"#2a2a3a",textAlign:"center",maxWidth:300,lineHeight:1.6}}>🔗 Real-time sync — both of you see the same data instantly.</div>
    </div>
  );

  return (
    <div style={{fontFamily:"'DM Sans',sans-serif",background:"#0a0a0f",minHeight:"100vh",color:"#e8e8f0"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        ::-webkit-scrollbar{width:4px;}::-webkit-scrollbar-track{background:#0a0a0f;}::-webkit-scrollbar-thumb{background:#2a2a3a;border-radius:2px;}
        .card{background:#111118;border:1px solid #1a1a28;border-radius:16px;}
        .bp{background:#c8f060;color:#0a0a0f;border:none;border-radius:10px;font-family:'DM Sans',sans-serif;font-weight:700;cursor:pointer;transition:all .2s;}
        .bp:hover{background:#d4f570;transform:translateY(-1px);}
        .bg{background:transparent;border:1px solid #2a2a3a;color:#777;border-radius:10px;font-family:'DM Sans',sans-serif;cursor:pointer;transition:all .2s;}
        .bg:hover{border-color:#555;color:#ccc;}
        .tab{background:transparent;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:13px;padding:7px 13px;border-radius:8px;transition:all .2s;font-weight:500;}
        .tab.on{background:#1e1e2e;color:#c8f060;}.tab:not(.on){color:#555;}.tab:not(.on):hover{color:#999;}
        input,select{background:#1a1a28;border:1px solid #252535;color:#e8e8f0;border-radius:10px;font-family:'DM Sans',sans-serif;outline:none;transition:border .2s;width:100%;}
        input:focus,select:focus{border-color:#c8f060;}input::placeholder{color:#444;}
        select option{background:#1a1a28;}optgroup{color:#555;font-size:11px;}
        .row{transition:background .15s;border-radius:10px;}.row:hover{background:#14141e;}
        .pbar{height:6px;border-radius:3px;background:#1a1a28;overflow:hidden;}
        .modal-bg{position:fixed;inset:0;background:rgba(0,0,0,0.85);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;z-index:100;padding:16px;overflow-y:auto;}
        .modal{background:#111118;border:1px solid #252535;border-radius:20px;width:100%;max-width:440px;max-height:90vh;overflow-y:auto;}
        .tbtn{flex:1;padding:9px 4px;border-radius:8px;border:1px solid #252535;background:transparent;color:#555;font-family:'DM Sans',sans-serif;font-weight:600;cursor:pointer;transition:all .2s;font-size:12px;}
        .tbtn.ei{background:rgba(16,185,129,.12);border-color:#10b981;color:#10b981;}
        .tbtn.ee{background:rgba(239,68,68,.12);border-color:#ef4444;color:#ef4444;}
        .tbtn.et{background:rgba(139,92,246,.12);border-color:#8b5cf6;color:#8b5cf6;}
        .chip{padding:5px 12px;border-radius:20px;border:1px solid #252535;background:transparent;font-family:'DM Sans',sans-serif;font-size:12px;cursor:pointer;transition:all .2s;font-weight:500;}
        .gh{font-size:11px;font-weight:700;letter-spacing:.08em;color:#3a3a4a;text-transform:uppercase;margin:20px 0 10px;padding-bottom:6px;border-bottom:1px solid #1a1a28;}
        .lbl{font-size:12px;color:#555;display:block;margin-bottom:5px;}
        .icon-grid{display:grid;grid-template-columns:repeat(9,1fr);gap:4px;margin-top:6px;}
        .icon-btn{background:#1a1a28;border:2px solid transparent;border-radius:8px;padding:6px;cursor:pointer;font-size:16px;text-align:center;transition:all .15s;}
        .icon-btn.sel{border-color:#c8f060;background:#1e2a10;}.icon-btn:hover{background:#252535;}
        .del-btn{background:transparent;border:none;cursor:pointer;color:#333;padding:4px;border-radius:6px;transition:color .2s;flex-shrink:0;}
        .del-btn:hover{color:#ef4444;}
        .add-row{display:flex;align-items:center;gap:8px;padding:8px;border-radius:10px;border:1px dashed #252535;cursor:pointer;color:#444;font-size:13px;transition:all .2s;margin-top:8px;}
        .add-row:hover{border-color:#555;color:#aaa;background:#0d0d16;}
        .form-box{background:#0d0d16;border:1px solid #1e1e2e;border-radius:12px;padding:16px;margin-top:8px;}
        .color-dot{width:20px;height:20px;border-radius:50%;cursor:pointer;border:2px solid transparent;transition:border .15s;flex-shrink:0;}
        .color-dot.sel{border-color:#fff;}
        .badge{display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:2px 8px;border-radius:8px;font-weight:600;white-space:nowrap;}
        .sett-tab{padding:7px 16px;border-radius:8px;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:13px;font-weight:500;transition:all .2s;}
        .sett-tab.on{background:#c8f060;color:#0a0a0f;}.sett-tab:not(.on){background:#1a1a28;color:#666;}.sett-tab:not(.on):hover{color:#aaa;}
        @keyframes spin{to{transform:rotate(360deg)}}.sp{animation:spin .8s linear infinite;}
        .live-dot{width:7px;height:7px;border-radius:50%;background:#10b981;display:inline-block;margin-right:5px;box-shadow:0 0 6px #10b981;}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}.syncing{animation:pulse 1s ease-in-out infinite;}
      `}</style>

      <div style={{maxWidth:980,margin:"0 auto",padding:"22px 16px 0"}}>

        {/* Header */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
          <div>
            <div style={{fontSize:19,fontWeight:700,letterSpacing:-0.5}}>💰 Family Tracker</div>
            <div style={{display:"flex",alignItems:"center",gap:6,marginTop:4}}>
              <div style={{width:7,height:7,borderRadius:"50%",background:USER_COLORS[currentUser]}}/>
              <span style={{fontSize:12,color:"#555"}}>{USER_EMOJI[currentUser]} <span style={{color:USER_COLORS[currentUser],fontWeight:600}}>{currentUser}</span></span>
              <button onClick={()=>setCU(null)} style={{background:"transparent",border:"none",color:"#333",cursor:"pointer",fontSize:11,textDecoration:"underline",padding:0}}>switch</button>
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:10,color:syncing?"#f59e0b":"#10b981",fontFamily:"'DM Mono',monospace",display:"flex",alignItems:"center"}}>
              {syncing
                ? <><span className="syncing" style={{marginRight:4}}>⏳</span>syncing…</>
                : <><span className="live-dot"/>live {lastSync&&lastSync.toLocaleTimeString()}</>
              }
            </span>
            <button className="bp" style={{padding:"9px 16px",fontSize:14,display:"flex",alignItems:"center",gap:6}}
              onClick={()=>{setForm({...mkForm(currentUser),account:firstMyAcc||mkForm(currentUser).account});setMod(true);}}>
              <PlusCircle size={15}/> Add
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div style={{display:"flex",gap:3,marginBottom:16,background:"#0d0d16",borderRadius:10,padding:4,width:"fit-content",flexWrap:"wrap"}}>
          {["dashboard","transactions","accounts","budgets","settings"].map(t=>(
            <button key={t} className={`tab ${tab===t?"on":""}`} onClick={()=>setTab(t)}>
              {t==="settings"?<span style={{display:"flex",alignItems:"center",gap:4}}><Settings size={12}/> Settings</span>:t.charAt(0).toUpperCase()+t.slice(1)}
            </button>
          ))}
        </div>

        {/* Filter chips */}
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:18,flexWrap:"wrap"}}>
          <span style={{fontSize:12,color:"#444"}}>View:</span>
          {["All",...USERS].map(u=>{
            const on=filterUser===u,col=u==="All"?"#c8f060":USER_COLORS[u];
            return <button key={u} className="chip" style={{color:on?col:"#555",borderColor:on?col:"#252535"}} onClick={()=>setFU(u)}>{u==="All"?"🏠 Combined":USER_EMOJI[u]+" "+u}</button>;
          })}
        </div>

        {/* ── DASHBOARD ── */}
        {tab==="dashboard"&&(
          <div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,marginBottom:16}}>
              {[
                {label:"Balance",value:balance,icon:<Wallet size={16}/>,col:balance>=0?"#c8f060":"#ef4444",bg:balance>=0?"rgba(200,240,96,.07)":"rgba(239,68,68,.07)"},
                {label:"Income", value:income, icon:<TrendingUp size={16}/>,col:"#10b981",bg:"rgba(16,185,129,.07)"},
                {label:"Expenses",value:expenses,icon:<TrendingDown size={16}/>,col:"#ef4444",bg:"rgba(239,68,68,.07)"},
              ].map(c=>(
                <div key={c.label} className="card" style={{padding:16}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                    <div style={{fontSize:12,color:"#555",marginBottom:8}}>{c.label}</div>
                    <div style={{background:c.bg,color:c.col,padding:"4px 6px",borderRadius:8}}>{c.icon}</div>
                  </div>
                  <div style={{fontSize:21,fontWeight:700,fontFamily:"'DM Mono',monospace",color:c.col,letterSpacing:-1}}>{fmt(c.value)}</div>
                </div>
              ))}
            </div>

            {filterUser==="All"&&transactions.length>0&&(
              <div className="card" style={{padding:16,marginBottom:16}}>
                <div style={{fontSize:13,fontWeight:600,color:"#777",marginBottom:14}}>Contribution Split</div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                  {USERS.map(u=>{
                    const uExp=transactions.filter(t=>t.type==="expense"&&t.addedBy===u).reduce((s,t)=>s+t.amount,0);
                    const uInc=transactions.filter(t=>t.type==="income"&&t.addedBy===u).reduce((s,t)=>s+t.amount,0);
                    const pct=expenses?Math.round((uExp/expenses)*100):0;
                    return(
                      <div key={u} style={{background:"#0d0d16",borderRadius:12,padding:14,borderLeft:`3px solid ${USER_COLORS[u]}`}}>
                        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:10}}><span style={{fontSize:18}}>{USER_EMOJI[u]}</span><span style={{fontWeight:700,color:USER_COLORS[u],fontSize:15}}>{u}</span></div>
                        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                          <div><div style={{fontSize:11,color:"#444"}}>Spent</div><div style={{fontFamily:"'DM Mono',monospace",fontWeight:700,color:"#ef4444",fontSize:14}}>{fmt(uExp)}</div><div style={{fontSize:10,color:"#333"}}>{pct}%</div></div>
                          <div><div style={{fontSize:11,color:"#444"}}>Earned</div><div style={{fontFamily:"'DM Mono',monospace",fontWeight:700,color:"#10b981",fontSize:14}}>{fmt(uInc)}</div></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div style={{display:"grid",gridTemplateColumns:"1.4fr 1fr",gap:12,marginBottom:16}}>
              <div className="card" style={{padding:20}}>
                <div style={{fontSize:13,fontWeight:600,color:"#777",marginBottom:16}}>6-Month Overview</div>
                <div style={{display:"flex",alignItems:"flex-end",gap:6,height:120}}>
                  {monthlyData.map((m,i)=>(
                    <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4,height:"100%"}}>
                      <div style={{flex:1,width:"100%",display:"flex",gap:2,alignItems:"flex-end"}}>
                        <div style={{flex:1,background:"#10b981",borderRadius:"3px 3px 0 0",height:`${(m.income/maxBar)*100}%`,minHeight:m.income?2:0,transition:"height .4s"}}/>
                        <div style={{flex:1,background:"#ef4444",borderRadius:"3px 3px 0 0",height:`${(m.expense/maxBar)*100}%`,minHeight:m.expense?2:0,transition:"height .4s"}}/>
                      </div>
                      <div style={{fontSize:10,color:"#444"}}>{m.label}</div>
                    </div>
                  ))}
                </div>
                <div style={{display:"flex",gap:12,marginTop:10}}>
                  {[["#10b981","Income"],["#ef4444","Expense"]].map(([col,lbl])=>(
                    <div key={lbl} style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:"#555"}}><div style={{width:8,height:8,borderRadius:2,background:col}}/>{lbl}</div>
                  ))}
                </div>
              </div>
              <div className="card" style={{padding:20}}>
                <div style={{fontSize:13,fontWeight:600,color:"#777",marginBottom:16}}>Top Spending</div>
                {expCats.flatMap(g=>g.items).filter(c=>spendByCat[c.name]>0).sort((a,b)=>spendByCat[b.name]-spendByCat[a.name]).slice(0,6).map(c=>{
                  const pct=expenses?(spendByCat[c.name]/expenses)*100:0;
                  return(<div key={c.name} style={{marginBottom:11}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}><span style={{fontSize:12}}>{c.icon} {c.name}</span><span style={{fontSize:12,fontFamily:"'DM Mono',monospace",color:"#777"}}>{fmt(spendByCat[c.name])}</span></div>
                    <div className="pbar"><div style={{height:"100%",width:`${pct}%`,background:c.color,borderRadius:3,transition:"width .4s"}}/></div>
                  </div>);
                })}
                {expCats.flatMap(g=>g.items).every(c=>!spendByCat[c.name])&&<div style={{color:"#333",fontSize:13,textAlign:"center",paddingTop:20}}>No expenses yet</div>}
              </div>
            </div>

            <div className="card" style={{padding:20}}>
              <div style={{fontSize:13,fontWeight:600,color:"#777",marginBottom:16}}>Recent Transactions</div>
              {ftx.slice(0,8).length===0?<div style={{color:"#333",fontSize:13,textAlign:"center",padding:"20px 0"}}>No transactions yet.</div>
              :ftx.slice(0,8).map(tx=>{
                const who=tx.addedBy||"—";
                if(tx.type==="transfer") return(
                  <div key={tx.id} className="row" style={{display:"flex",alignItems:"center",gap:10,padding:"9px 8px"}}>
                    <div style={{fontSize:18,width:28,textAlign:"center"}}>↔️</div>
                    <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:500}}>{tx.note||"Fund Transfer"}</div><div style={{fontSize:11,color:"#444",fontFamily:"'DM Mono',monospace"}}>{tx.date} · {keyLabel(tx.fromAccount)} → {keyLabel(tx.toAccount)}</div></div>
                    <div className="badge" style={{background:"rgba(139,92,246,.12)",color:"#8b5cf6"}}>{USER_EMOJI[who]} Transfer</div>
                    <div style={{fontFamily:"'DM Mono',monospace",fontWeight:700,color:"#8b5cf6",fontSize:14,minWidth:70,textAlign:"right"}}>{fmt(tx.amount)}</div>
                  </div>
                );
                const meta=catMeta(tx.category,expCats);
                return(
                  <div key={tx.id} className="row" style={{display:"flex",alignItems:"center",gap:10,padding:"9px 8px"}}>
                    <div style={{fontSize:18,width:28,textAlign:"center"}}>{meta.icon}</div>
                    <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:500,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{tx.note||tx.category}</div><div style={{fontSize:11,color:"#444",fontFamily:"'DM Mono',monospace"}}>{tx.date} · {keyLabel(tx.account)}</div></div>
                    <div className="badge" style={{background:(USER_COLORS[who]||"#666")+"1a",color:USER_COLORS[who]||"#777"}}>{USER_EMOJI[who]} {who}</div>
                    <div style={{fontFamily:"'DM Mono',monospace",fontWeight:700,color:tx.type==="income"?"#10b981":"#ef4444",fontSize:14,minWidth:70,textAlign:"right"}}>{tx.type==="income"?"+":"-"}{fmt(tx.amount)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TRANSACTIONS ── */}
        {tab==="transactions"&&(
          <div className="card" style={{padding:20}}>
            <div style={{fontSize:13,fontWeight:600,color:"#777",marginBottom:16}}>All Transactions ({ftx.length})</div>
            {ftx.length===0?<div style={{color:"#333",fontSize:13,textAlign:"center",padding:"40px 0"}}>No transactions yet.</div>
            :ftx.map(tx=>{
              const who=tx.addedBy||"—";
              if(tx.type==="transfer") return(
                <div key={tx.id} className="row" style={{display:"flex",alignItems:"center",gap:10,padding:"9px 8px"}}>
                  <div style={{fontSize:18,width:28,textAlign:"center"}}>↔️</div>
                  <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:500}}>{tx.note||"Fund Transfer"}</div><div style={{fontSize:11,color:"#444",fontFamily:"'DM Mono',monospace"}}>{tx.date} · {keyLabel(tx.fromAccount)} → {keyLabel(tx.toAccount)}</div></div>
                  <div className="badge" style={{background:"rgba(139,92,246,.12)",color:"#8b5cf6"}}>{USER_EMOJI[who]} Transfer</div>
                  <div style={{fontFamily:"'DM Mono',monospace",fontWeight:700,color:"#8b5cf6",fontSize:14,minWidth:70,textAlign:"right"}}>{fmt(tx.amount)}</div>
                  {tx.addedBy===currentUser&&<button className="del-btn" onClick={()=>delTx(tx.id)}><Trash2 size={14}/></button>}
                </div>
              );
              const meta=catMeta(tx.category,expCats);
              return(
                <div key={tx.id} className="row" style={{display:"flex",alignItems:"center",gap:10,padding:"9px 8px"}}>
                  <div style={{fontSize:18,width:28,textAlign:"center"}}>{meta.icon}</div>
                  <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:500,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{tx.note||tx.category}</div><div style={{fontSize:11,color:"#444",fontFamily:"'DM Mono',monospace"}}>{tx.date} · {tx.category} · {keyLabel(tx.account)}</div></div>
                  <div className="badge" style={{background:(USER_COLORS[who]||"#666")+"1a",color:USER_COLORS[who]||"#777"}}>{USER_EMOJI[who]} {who}</div>
                  <div style={{fontFamily:"'DM Mono',monospace",fontWeight:700,color:tx.type==="income"?"#10b981":"#ef4444",fontSize:14,minWidth:70,textAlign:"right"}}>{tx.type==="income"?"+":"-"}{fmt(tx.amount)}</div>
                  {tx.addedBy===currentUser&&<button className="del-btn" onClick={()=>delTx(tx.id)}><Trash2 size={14}/></button>}
                </div>
              );
            })}
          </div>
        )}

        {/* ── ACCOUNTS ── */}
        {tab==="accounts"&&(
          <div>
            {[...USERS,"Joint"].map(owner=>(
              <div key={owner}>
                <div className="gh">{owner==="Joint"?"🏠 Joint":USER_EMOJI[owner]+" "+owner+"'s Accounts"}</div>
                {(accGroups[owner]||[]).map(grp=>(
                  <div key={grp.group}>
                    <div style={{fontSize:11,color:"#3a3a4a",fontWeight:600,letterSpacing:".05em",textTransform:"uppercase",marginBottom:8,marginTop:12}}>{grp.group}</div>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:10}}>
                      {grp.items.map(acc=>{
                        const key=`${owner}|${acc.name}`;
                        const bal=calcBalance(key,transactions,openingBal);
                        const ob=openingBal[key]||0;
                        const txCount=transactions.filter(t=>t.account===key||t.fromAccount===key||t.toAccount===key).length;
                        return(
                          <div key={key} className="card" style={{padding:14,borderLeft:`3px solid ${acc.color}33`}}>
                            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
                              <div style={{width:34,height:34,borderRadius:8,background:acc.color+"15",display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}}>{acc.icon}</div>
                              <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{acc.name}</div><div style={{fontSize:11,color:"#444"}}>{txCount} txn{txCount!==1?"s":""}</div></div>
                            </div>
                            <div style={{background:"#0d0d16",borderRadius:10,padding:"10px 12px",marginBottom:10}}>
                              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
                                <span style={{fontSize:11,color:"#555"}}>Balance</span>
                                <span style={{fontFamily:"'DM Mono',monospace",fontWeight:700,fontSize:16,color:bal>=0?"#c8f060":"#ef4444"}}>{fmt(bal)}</span>
                              </div>
                              <div style={{fontSize:10,color:"#333",marginTop:3}}>Opening: {fmt(ob)}</div>
                            </div>
                            {obEdit===key
                              ?<div style={{display:"flex",gap:6}}>
                                  <input value={obVal} onChange={e=>setOBV(e.target.value)} type="number" placeholder="Opening ₹" style={{padding:"6px 10px",fontSize:13}} onKeyDown={e=>e.key==="Enter"&&saveOpeningBal(key)}/>
                                  <button className="bp" style={{padding:"6px 12px",fontSize:12}} onClick={()=>saveOpeningBal(key)}>Set</button>
                                  <button className="bg" style={{padding:"6px 10px",fontSize:12}} onClick={()=>setOBE(null)}>✕</button>
                                </div>
                              :<button onClick={()=>{setOBE(key);setOBV(ob||"");}} style={{fontSize:11,color:"#444",background:"transparent",border:"1px solid #1e1e2e",borderRadius:8,cursor:"pointer",padding:"5px 10px",width:"100%",fontFamily:"'DM Sans',sans-serif",transition:"border .2s"}}
                                  onMouseEnter={e=>e.currentTarget.style.borderColor="#444"} onMouseLeave={e=>e.currentTarget.style.borderColor="#1e1e2e"}>
                                  {ob>0?"✏️ Edit opening balance":"+ Set opening balance"}
                                </button>
                            }
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* ── BUDGETS ── */}
        {tab==="budgets"&&(
          <div>
            <div style={{fontSize:12,color:"#444",marginBottom:16}}>Monthly limits — shared between Ram & Kiru.</div>
            {expCats.map(grp=>(
              <div key={grp.group}>
                <div className="gh">{grp.group}</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:10,marginBottom:4}}>
                  {grp.items.map(cat=>{
                    const spent=spendByCat[cat.name]||0,budget=budgets[cat.name]||0;
                    const pct=budget?Math.min((spent/budget)*100,100):0,over=budget&&spent>budget;
                    return(
                      <div key={cat.name} className="card" style={{padding:14}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                          <div style={{display:"flex",alignItems:"center",gap:7}}><span style={{fontSize:18}}>{cat.icon}</span><div><div style={{fontSize:13,fontWeight:500}}>{cat.name}</div><div style={{fontSize:11,color:"#444",fontFamily:"'DM Mono',monospace"}}>{fmt(spent)}{budget?` / ${fmt(budget)}`:" · no limit"}</div></div></div>
                          <div style={{display:"flex",gap:4}}>{over&&<span style={{fontSize:10,background:"rgba(239,68,68,.12)",color:"#ef4444",padding:"2px 6px",borderRadius:4,fontWeight:600}}>Over!</span>}<Target size={13} color="#444" style={{cursor:"pointer"}} onClick={()=>{setBE(cat.name);setBV(budgets[cat.name]||"");}}/></div>
                        </div>
                        {budgetEdit===cat.name
                          ?<div style={{display:"flex",gap:6}}><input value={budgetVal} onChange={e=>setBV(e.target.value)} type="number" placeholder="₹" style={{padding:"6px 10px",fontSize:13}} onKeyDown={e=>e.key==="Enter"&&saveBudget(cat.name)}/><button className="bp" style={{padding:"6px 12px",fontSize:12}} onClick={()=>saveBudget(cat.name)}>Set</button><button className="bg" style={{padding:"6px 10px",fontSize:12}} onClick={()=>setBE(null)}>✕</button></div>
                          :<div><div className="pbar"><div style={{height:"100%",width:`${pct}%`,background:over?"#ef4444":pct>75?"#f59e0b":cat.color,borderRadius:3,transition:"width .4s"}}/></div>{budget>0&&<div style={{fontSize:10,color:"#444",marginTop:4,display:"flex",justifyContent:"space-between"}}><span>{Math.round(pct)}%</span><span>{fmt(Math.max(budget-spent,0))} left</span></div>}{!budget&&<button style={{fontSize:11,color:"#333",background:"transparent",border:"none",cursor:"pointer",marginTop:4,textDecoration:"underline",padding:0}} onClick={()=>{setBE(cat.name);setBV("");}}>+ Set limit</button>}</div>
                        }
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── SETTINGS ── */}
        {tab==="settings"&&(
          <div>
            <div style={{display:"flex",gap:8,marginBottom:24}}>
              <button className={`sett-tab ${settSection==="categories"?"on":""}`} onClick={()=>setSS("categories")}>📂 Categories</button>
              <button className={`sett-tab ${settSection==="accounts"?"on":""}`} onClick={()=>setSS("accounts")}>🏦 Accounts</button>
            </div>

            {settSection==="categories"&&(
              <div>
                <div style={{fontSize:12,color:"#555",marginBottom:16}}>Add or remove expense categories. Shared between Ram & Kiru.</div>
                {expCats.map(grp=>(
                  <div key={grp.group}>
                    <div className="gh">{grp.group}</div>
                    <div style={{display:"flex",flexDirection:"column",gap:6}}>
                      {grp.items.map(item=>(
                        <div key={item.name} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",background:"#111118",border:"1px solid #1a1a28",borderRadius:10}}>
                          <div style={{width:32,height:32,borderRadius:8,background:item.color+"18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}}>{item.icon}</div>
                          <div style={{flex:1}}><div style={{fontSize:13,fontWeight:500}}>{item.name}</div><div style={{fontSize:11,color:"#444"}}>{spendByCat[item.name]>0?`${fmt(spendByCat[item.name])} spent`:"No spending yet"}</div></div>
                          <div style={{width:10,height:10,borderRadius:"50%",background:item.color,flexShrink:0}}/>
                          <button className="del-btn" onClick={()=>deleteCategory(grp.group,item.name)}><Trash2 size={14}/></button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {!showNCForm
                  ?<button className="add-row" onClick={()=>setSNCF(true)} style={{marginTop:20}}><Plus size={15}/> Add New Category</button>
                  :<div className="form-box" style={{marginTop:20}}>
                    <div style={{fontSize:14,fontWeight:600,marginBottom:14,color:"#c8f060"}}>New Category</div>
                    <div style={{display:"flex",flexDirection:"column",gap:12}}>
                      <div><div className="lbl">Name</div><input value={newCat.name} onChange={e=>setNC(p=>({...p,name:e.target.value}))} placeholder="e.g. Pet Care" style={{padding:"8px 12px",fontSize:14}}/></div>
                      <div><div className="lbl">Group</div><select value={newCat.group} onChange={e=>setNC(p=>({...p,group:e.target.value}))} style={{padding:"8px 12px",fontSize:14}}>{expCats.map(g=><option key={g.group} value={g.group}>{g.group}</option>)}<option value="__new__">+ Create new group…</option></select></div>
                      {newCat.group==="__new__"&&<div><div className="lbl">New Group Name</div><input value={newCat.newGroup} onChange={e=>setNC(p=>({...p,newGroup:e.target.value}))} placeholder="e.g. Kids" style={{padding:"8px 12px",fontSize:14}}/></div>}
                      <div><div className="lbl">Icon</div><div className="icon-grid">{CAT_ICONS.map(ic=><div key={ic} className={`icon-btn ${newCat.icon===ic?"sel":""}`} onClick={()=>setNC(p=>({...p,icon:ic}))}>{ic}</div>)}</div></div>
                      <div><div className="lbl">Color</div><div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:4}}>{COLORS.map(col=><div key={col} className={`color-dot ${newCat.color===col?"sel":""}`} style={{background:col}} onClick={()=>setNC(p=>({...p,color:col}))}/>)}</div></div>
                      <div style={{display:"flex",gap:8,marginTop:4}}><button className="bp" style={{flex:1,padding:"10px"}} onClick={addCategory}>Add Category</button><button className="bg" style={{padding:"10px 14px"}} onClick={()=>setSNCF(false)}>Cancel</button></div>
                    </div>
                  </div>
                }
              </div>
            )}

            {settSection==="accounts"&&(
              <div>
                <div style={{fontSize:12,color:"#555",marginBottom:16}}>Add, rename, or remove accounts. Renaming is independent per account.</div>
                {[...USERS,"Joint"].map(owner=>(
                  <div key={owner}>
                    <div className="gh">{owner==="Joint"?"🏠 Joint":USER_EMOJI[owner]+" "+owner}</div>
                    <div style={{display:"flex",flexDirection:"column",gap:6}}>
                      {(accGroups[owner]||[]).flatMap(grp=>grp.items.map(acc=>({...acc,grp:grp.group}))).map(acc=>{
                        const key=`${owner}|${acc.name}`;
                        const txCount=transactions.filter(t=>t.account===key||t.fromAccount===key||t.toAccount===key).length;
                        const isEditing=accRename?.key===key;
                        return(
                          <div key={key} style={{background:"#111118",border:"1px solid #1a1a28",borderRadius:10,overflow:"hidden"}}>
                            <div style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px"}}>
                              <div style={{width:32,height:32,borderRadius:8,background:acc.color+"18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}}>{acc.icon}</div>
                              <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:500,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{acc.name}</div><div style={{fontSize:11,color:"#444"}}>{acc.grp} · {txCount} txn{txCount!==1?"s":""}</div></div>
                              <button className="del-btn" style={{color:isEditing?"#c8f060":"#444"}} onClick={()=>{if(isEditing){setAR(null);setARV("");}else{setAR({key,owner,grp:acc.grp,oldName:acc.name});setARV(acc.name);}}}><Pencil size={13}/></button>
                              <button className="del-btn" onClick={()=>deleteAccount(owner,acc.grp,acc.name)}><Trash2 size={14}/></button>
                            </div>
                            {isEditing&&(
                              <div style={{display:"flex",gap:6,padding:"0 12px 12px"}}>
                                <input value={accRenameVal} onChange={e=>setARV(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")renameAccount(owner,acc.grp,acc.name);if(e.key==="Escape"){setAR(null);setARV("");}}} autoFocus placeholder="New account name" style={{flex:1,padding:"7px 10px",fontSize:13,borderColor:"#c8f060"}}/>
                                <button className="bp" style={{padding:"7px 12px",fontSize:12,display:"flex",alignItems:"center",gap:4}} onClick={()=>renameAccount(owner,acc.grp,acc.name)}><Check size={13}/> Save</button>
                                <button className="bg" style={{padding:"7px 10px",fontSize:12}} onClick={()=>{setAR(null);setARV("");}}>✕</button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {!showNAForm
                  ?<button className="add-row" onClick={()=>setSNAF(true)} style={{marginTop:20}}><Plus size={15}/> Add New Account</button>
                  :<div className="form-box" style={{marginTop:20}}>
                    <div style={{fontSize:14,fontWeight:600,marginBottom:14,color:"#c8f060"}}>New Account</div>
                    <div style={{display:"flex",flexDirection:"column",gap:12}}>
                      <div><div className="lbl">Owner</div><select value={newAcc.owner} onChange={e=>setNA(p=>({...p,owner:e.target.value,group:(accGroups[e.target.value]||[])[0]?.group||"Cash"}))} style={{padding:"8px 12px",fontSize:14}}>{[...USERS,"Joint"].map(o=><option key={o} value={o}>{o==="Joint"?"🏠 Joint":USER_EMOJI[o]+" "+o}</option>)}</select></div>
                      <div><div className="lbl">Account Name</div><input value={newAcc.name} onChange={e=>setNA(p=>({...p,name:e.target.value}))} placeholder="e.g. SBI Savings" style={{padding:"8px 12px",fontSize:14}}/></div>
                      <div><div className="lbl">Type</div><div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>{ACC_TYPE_OPTS.map(t=>(<button key={t.type} onClick={()=>setNA(p=>({...p,type:t.type}))} style={{padding:"8px 4px",borderRadius:8,border:`2px solid ${newAcc.type===t.type?t.color:"#252535"}`,background:newAcc.type===t.type?t.color+"15":"transparent",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:4,transition:"all .15s"}}><span style={{fontSize:18}}>{t.icon}</span><span style={{fontSize:11,color:newAcc.type===t.type?t.color:"#555",fontFamily:"'DM Sans',sans-serif",fontWeight:500}}>{t.label}</span></button>))}</div></div>
                      <div><div className="lbl">Group</div><select value={newAcc.group} onChange={e=>setNA(p=>({...p,group:e.target.value}))} style={{padding:"8px 12px",fontSize:14}}>{(accGroups[newAcc.owner]||[]).map(g=><option key={g.group} value={g.group}>{g.group}</option>)}<option value="__new__">+ Create new group…</option></select></div>
                      {newAcc.group==="__new__"&&<div><div className="lbl">New Group Name</div><input value={newAcc.newGroup} onChange={e=>setNA(p=>({...p,newGroup:e.target.value}))} placeholder="e.g. Savings" style={{padding:"8px 12px",fontSize:14}}/></div>}
                      <div style={{display:"flex",gap:8,marginTop:4}}><button className="bp" style={{flex:1,padding:"10px"}} onClick={addAccount}>Add Account</button><button className="bg" style={{padding:"10px 14px"}} onClick={()=>setSNAF(false)}>Cancel</button></div>
                    </div>
                  </div>
                }
              </div>
            )}
          </div>
        )}

        <div style={{height:48}}/>
      </div>

      {/* ── ADD TRANSACTION MODAL ── */}
      {showModal&&(
        <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setMod(false)}>
          <div className="modal" style={{padding:24}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <div><div style={{fontSize:16,fontWeight:700}}>Add Transaction</div><div style={{fontSize:12,color:"#555",marginTop:2}}>as {USER_EMOJI[currentUser]} <span style={{color:USER_COLORS[currentUser],fontWeight:600}}>{currentUser}</span></div></div>
              <button onClick={()=>setMod(false)} style={{background:"transparent",border:"none",color:"#555",cursor:"pointer"}}><X size={18}/></button>
            </div>
            <div style={{display:"flex",gap:8,marginBottom:18}}>
              <button className={`tbtn ${form.type==="expense"?"ee":""}`} onClick={()=>setForm(f=>({...f,type:"expense"}))}>↓ Expense</button>
              <button className={`tbtn ${form.type==="income"?"ei":""}`}  onClick={()=>setForm(f=>({...f,type:"income"}))}>↑ Income</button>
              <button className={`tbtn ${form.type==="transfer"?"et":""}`} onClick={()=>setForm(f=>({...f,type:"transfer",fromAccount:firstMyAcc,toAccount:""}))}>↔ Transfer</button>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:13}}>
              <div><div className="lbl">Amount (₹)</div><input value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} type="number" placeholder="0" style={{padding:"12px 14px",fontSize:20,fontFamily:"'DM Mono',monospace",fontWeight:700}}/></div>
              {form.type==="transfer"&&(
                <>
                  <div><div className="lbl">From Account</div><select value={form.fromAccount} onChange={e=>setForm(f=>({...f,fromAccount:e.target.value}))} style={{padding:"10px 14px",fontSize:14}}>{[...USERS,"Joint"].map(owner=>(<optgroup key={owner} label={owner==="Joint"?"🏠 Joint":USER_EMOJI[owner]+" "+owner}>{flatAccounts(owner,accGroups).map(a=><option key={a.key} value={a.key}>{a.icon} {a.name}</option>)}</optgroup>))}</select></div>
                  <div style={{textAlign:"center",color:"#8b5cf6",fontSize:20}}>↓</div>
                  <div><div className="lbl">To Account</div><select value={form.toAccount} onChange={e=>setForm(f=>({...f,toAccount:e.target.value}))} style={{padding:"10px 14px",fontSize:14}}><option value="">— Select —</option>{[...USERS,"Joint"].map(owner=>(<optgroup key={owner} label={owner==="Joint"?"🏠 Joint":USER_EMOJI[owner]+" "+owner}>{flatAccounts(owner,accGroups).filter(a=>a.key!==form.fromAccount).map(a=><option key={a.key} value={a.key}>{a.icon} {a.name}</option>)}</optgroup>))}</select></div>
                </>
              )}
              {form.type!=="transfer"&&(
                <>
                  <div><div className="lbl">{form.type==="income"?"Income Type":"Category"}</div>
                    {form.type==="income"
                      ?<select value={form.incomeType} onChange={e=>setForm(f=>({...f,incomeType:e.target.value}))} style={{padding:"10px 14px",fontSize:14}}>{INCOME_TYPES.map(c=><option key={c.name} value={c.name}>{c.icon} {c.name}</option>)}</select>
                      :<select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))} style={{padding:"10px 14px",fontSize:14}}>{expCats.map(grp=>(<optgroup key={grp.group} label={grp.group}>{grp.items.map(c=><option key={c.name} value={c.name}>{c.icon} {c.name}</option>)}</optgroup>))}</select>
                    }
                  </div>
                  <div><div className="lbl">Account / Card</div>
                    <select value={form.account} onChange={e=>setForm(f=>({...f,account:e.target.value}))} style={{padding:"10px 14px",fontSize:14}}>
                      {(accGroups[currentUser]||[]).map(grp=>(<optgroup key={grp.group} label={grp.group}>{grp.items.map(a=><option key={`${currentUser}|${a.name}`} value={`${currentUser}|${a.name}`}>{a.icon} {a.name}</option>)}</optgroup>))}
                      <optgroup label="🏠 Joint">{flatAccounts("Joint",accGroups).map(a=><option key={a.key} value={a.key}>{a.icon} {a.name}</option>)}</optgroup>
                      <optgroup label={`${USER_EMOJI[otherUser]} ${otherUser}`}>{flatAccounts(otherUser,accGroups).map(a=><option key={a.key} value={a.key}>{a.icon} {a.name}</option>)}</optgroup>
                    </select>
                  </div>
                </>
              )}
              <div><div className="lbl">Note (optional)</div><input value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))} type="text" placeholder={form.type==="transfer"?"e.g. April SIP":"e.g. Swiggy dinner"} style={{padding:"10px 14px",fontSize:14}}/></div>
              <div><div className="lbl">Date</div><input value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))} type="date" style={{padding:"10px 14px",fontSize:14}}/></div>
            </div>
            <button className="bp" style={{width:"100%",padding:"13px",fontSize:15,marginTop:20}} onClick={addTx}>
              {form.type==="transfer"?"↔️ Transfer Funds":form.type==="income"?"Add Income":"Add Expense"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
