 "use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, Building2, CalendarDays,
  Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Home, Menu,
  MessageCircle, MoreHorizontal, Plus, Search, Send, Settings, ShieldCheck,
  SlidersHorizontal, Sparkles, Users, X, BedDouble, Bath, MapPin
} from "lucide-react";

type Lead = { followUpDate?: string; assignedAgentId?: string; id: number | string; name: string; email: string; phone: string; interest: string; budget: string; status: "Pending Approval" | "Approved" | "Rejected" | "New" | "Contacted" | "Qualified" | "Viewing"; source: string; created: string };
type Property = { assignedAgentId?: string; id: number | string; name: string; location: string; price: string; beds: number; baths: number; area: string; status: string; tone: string; propertyType: string; description: string };
type Agent = { id: string; name: string; email: string; phone: string; role: string; location: string; availability: string; active: boolean; specialization: string };
type ChatMessage = { role: "assistant" | "user"; text: string };
type LeadDraft = { name: string; email: string; phone: string; interest: string; budget: string };

const initialLeads: Lead[] = [
  { id: 1, name: "Ama Mensah", email: "ama.mensah@example.com", phone: "+233 24 555 0182", interest: "Modern 3-bedroom apartment", budget: "GH₵ 1.2M – 1.5M", status: "Qualified", source: "Website", created: "Today, 9:42 AM" },
  { id: 2, name: "Kwame Asante", email: "kwame.asante@example.com", phone: "+233 55 318 2041", interest: "East Legon family home", budget: "GH₵ 2M – 2.5M", status: "Viewing", source: "WhatsApp", created: "Today, 8:15 AM" },
  { id: 3, name: "Nana Osei", email: "nana.osei@example.com", phone: "+233 20 781 3320", interest: "2-bedroom apartment", budget: "GH₵ 800K – 1M", status: "Contacted", source: "Facebook", created: "Yesterday" },
  { id: 4, name: "Esi Boateng", email: "esi.boateng@example.com", phone: "+233 27 401 1198", interest: "Luxury townhouse", budget: "GH₵ 3M+", status: "New", source: "Instagram", created: "Yesterday" },
  { id: 5, name: "Daniel Owusu", email: "daniel.owusu@example.com", phone: "+233 50 220 9471", interest: "Land in Airport Residential", budget: "GH₵ 1M – 1.3M", status: "Qualified", source: "Website", created: "Dec 20" },
];
const initialProperties: Property[] = [
  { id: 1, name: "The Aurelia Residence", location: "East Legon, Accra", price: "GH₵ 1,450,000", beds: 3, baths: 3, area: "210 m²", status: "Available", tone: "from-amber-100 to-orange-200", propertyType: "Apartment", description: "" },
  { id: 2, name: "Palm Court Apartments", location: "Airport Residential, Accra", price: "GH₵ 980,000", beds: 2, baths: 2, area: "145 m²", status: "Available", tone: "from-slate-200 to-slate-300", propertyType: "Apartment", description: "" },
  { id: 3, name: "Cedar Grove Villas", location: "Cantonments, Accra", price: "GH₵ 2,800,000", beds: 4, baths: 4, area: "320 m²", status: "Viewing", tone: "from-emerald-100 to-teal-200", propertyType: "Villa", description: "" },
];
const initialMessages: ChatMessage[] = [
  { role: "assistant", text: "Good morning! I’m your real estate AI assistant. I can help qualify enquiries, recommend matching properties and arrange viewings. What would you like to do?" },
];

const navItems = [
  { key: "Overview", icon: Home }, { key: "Intelligence", icon: Activity }, { key: "AI Assistant", icon: Sparkles },
  { key: "Leads", icon: Users }, { key: "Properties", icon: Building2 },
  { key: "Viewings", icon: CalendarDays }, { key: "Agents", icon: Users },
];

function renderAssistantText(text: string) {
  const renderInline = (line: string, key: string) => {
    const parts = line.split(/(\*\*.*?\*\*)/g);
    return <p key={key} className="leading-6">{parts.map((part, index) => part.startsWith("**") && part.endsWith("**")
      ? <strong key={index} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>
      : <span key={index}>{part}</span>)}</p>;
  };
  return <div className="space-y-2.5">
    {text.split("\n").map((raw, index) => {
      const line = raw.trim();
      if (!line) return <div key={index} className="h-1" />;
      if (/^[-•]\s/.test(line)) return <div key={index} className="flex gap-2 pl-1"><span className="text-emerald-600">•</span><div className="min-w-0 flex-1">{renderInline(line.replace(/^[-•]\s/, ""), "line")}</div></div>;
      if (/^#{1,3}\s/.test(line)) return <div key={index} className="pt-1 text-sm font-semibold text-slate-900">{line.replace(/^#{1,3}\s/, "")}</div>;
      return renderInline(line, String(index));
    })}
  </div>;
}

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    "Pending Approval": "bg-amber-50 text-amber-700", Approved: "bg-emerald-50 text-emerald-700", Rejected: "bg-rose-50 text-rose-700", New: "bg-sky-50 text-sky-700", Contacted: "bg-amber-50 text-amber-700",
    Qualified: "bg-emerald-50 text-emerald-700", Viewing: "bg-violet-50 text-violet-700",
    Available: "bg-emerald-50 text-emerald-700",
  };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${styles[status] || "bg-slate-100 text-slate-600"}`}>{status}</span>;
}

export default function Dashboard() {
  const [active, setActive] = useState("Overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [compactDashboard, setCompactDashboard] = useState(false);
  const [leads, setLeads] = useState(initialLeads);
  const [properties, setProperties] = useState(initialProperties);
  const [messages, setMessages] = useState(initialMessages);
  const [chatInput, setChatInput] = useState("");
  const [search, setSearch] = useState("");
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [propertyModal, setPropertyModal] = useState(false);
  const [showArchivedProperties, setShowArchivedProperties] = useState(false);
  const [propertyActionBusy, setPropertyActionBusy] = useState<string | number | null>(null);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [propertySaving, setPropertySaving] = useState(false);
  const [propertyError, setPropertyError] = useState("");
  const [propertyForm, setPropertyForm] = useState({ name: "", location: "", price: "", beds: "0", baths: "0", area: "", status: "Available", propertyType: "Apartment", description: "" });
  const [leadForm, setLeadForm] = useState({ name: "", email: "", phone: "", interest: "", budget: "" });
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadError, setLeadError] = useState("");
  const [viewings, setViewings] = useState<{id:string|number;name:string;property:string;date:string;time:string;status:string;assignedAgentId?:string}[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [agentModal, setAgentModal] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [agentSaving, setAgentSaving] = useState(false);
  const [agentError, setAgentError] = useState("");
  const [agentForm, setAgentForm] = useState({ name: "", email: "", phone: "", role: "Sales Agent", location: "", availability: "Available", specialization: "", active: true });
  const [viewingForm, setViewingForm] = useState({name:"",property:"",date:"",time:""});
  const [viewingSaving,setViewingSaving]=useState(false);
  const [viewingError,setViewingError]=useState("");
  const [viewingNotice,setViewingNotice]=useState("");
  const [viewingActionBusy,setViewingActionBusy]=useState<string|number|null>(null);
  const [crmLoading, setCrmLoading] = useState(true);
  const [crmError, setCrmError] = useState("");
  const [leadActionBusy, setLeadActionBusy] = useState<string | number | null>(null);
  const [leadActionError, setLeadActionError] = useState("");
  const [intelligenceQuestion, setIntelligenceQuestion] = useState("");
  const [intelligenceAnswer, setIntelligenceAnswer] = useState("");
  const [intelligenceLoading, setIntelligenceLoading] = useState(false);
  const [intelligenceError, setIntelligenceError] = useState("");
  const [briefing, setBriefing] = useState("");
  const [revoPanelOpen, setRevoPanelOpen] = useState(false);
  const [suggestedActionBusy, setSuggestedActionBusy] = useState(false);
  const [suggestedActionMessage, setSuggestedActionMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadCrm() {
      try {
        const response = await fetch("/api/crm", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || data.error || "Could not load Notion CRM data.");
        if (cancelled) return;

        const text = (value: unknown) => value == null ? "" : String(value);
        const pick = (row: Record<string, unknown>, ...keys: string[]) => {
          for (const key of keys) if (row[key] != null && row[key] !== "") return row[key];
          return "";
        };

        if (Array.isArray(data.leads)) {
          setLeads(data.leads.map((row: Record<string, unknown>, index: number) => {
            const status = text(pick(row, "Lead Status", "Status"));
            const normalizedStatus = status.toLowerCase().includes("reject") ? "Rejected" : status.toLowerCase().includes("approv") ? "Approved" : status.toLowerCase().includes("pending") || status.toLowerCase() === "new" ? "Pending Approval" : status.toLowerCase().includes("view") ? "Viewing" : status.toLowerCase().includes("qual") ? "Qualified" : status.toLowerCase().includes("contact") ? "Contacted" : "Pending Approval";
            return {
              id: text(row.id) || index + 1,
              followUpDate: text(pick(row, "Next Follow-up", "Follow-up Date", "Follow Up Date")) || "",
              assignedAgentId: Array.isArray(pick(row, "Assigned Agent", "Agent")) ? String((pick(row, "Assigned Agent", "Agent") as string[])[0] || "") : "",
              name: text(pick(row, "Lead Name", "Name", "Title")) || "Unnamed lead",
              email: text(pick(row, "Email")),
              phone: text(pick(row, "Phone Number", "Phone")),
              interest: [pick(row, "Preferred Property Type", "Property Type"), pick(row, "Preferred Location", "Location")].filter(Boolean).map(text).join(" · ") || text(pick(row, "Notes")) || "Property enquiry",
              budget: pick(row, "Budget") ? "GH₵ " + Number(pick(row, "Budget")).toLocaleString() : "Not specified",
              status: normalizedStatus,
              source: text(pick(row, "Lead Source", "Source")) || "Not specified",
              created: text(row.createdAt) ? new Date(text(row.createdAt)).toLocaleDateString() : "—",
            } as Lead;
          }));
        }

        if (Array.isArray(data.properties)) {
          setProperties(data.properties.map((row: Record<string, unknown>, index: number) => ({
            id: text(row.id) || index + 1,
            assignedAgentId: Array.isArray(pick(row, "Assigned Agent", "Agent")) ? String((pick(row, "Assigned Agent", "Agent") as string[])[0] || "") : "",
            name: text(pick(row, "Property Name", "Name", "Title")) || "Unnamed property",
            location: text(pick(row, "Location")) || "Location not specified",
            price: pick(row, "Price") ? "GH₵ " + Number(pick(row, "Price")).toLocaleString() : "Price on request",
            beds: Number(pick(row, "Bedrooms") || 0),
            baths: Number(pick(row, "Bathrooms") || 0),
            area: pick(row, "Area (m²)") ? text(pick(row, "Area (m²)")) + " m²" : "",
            status: text(pick(row, "Status")) || "Unlisted",
            propertyType: text(pick(row, "Property Type")) || "Apartment",
            description: text(pick(row, "Description")),
            tone: ["from-amber-100 to-orange-200", "from-slate-200 to-slate-300", "from-emerald-100 to-teal-200"][index % 3],
          })));
        }

        if (Array.isArray(data.agents)) {
          setAgents(data.agents.map((row: Record<string, unknown>, index: number) => ({
            id: text(row.id) || String(index + 1), name: text(pick(row, "Agent Name", "Name", "Title")) || "Unnamed agent",
            email: text(pick(row, "Email")), phone: text(pick(row, "Phone Number", "Phone")),
            role: text(pick(row, "Role")) || "Agent", location: text(pick(row, "Assigned Locations")),
            availability: text(pick(row, "Availability")) || "Not specified", active: Boolean(pick(row, "Active")),
            specialization: text(pick(row, "Specialization")),
          })));
        }

        if (Array.isArray(data.viewings)) {
          setViewings(data.viewings.map((row: Record<string, unknown>, index: number) => {
            const title = text(row.title);
            const titleParts = title.split(/\s+[—–-]\s+/).map((part) => part.trim());
            const dateEntry = Object.entries(row).find(([key, value]) => /date/i.test(key) && typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value));
            const timeEntry = Object.entries(row).find(([key, value]) => /time/i.test(key) && typeof value === "string" && value.trim());
            return {
              id: text(row.id) || index + 1,
              name: text(pick(row, "Customer", "Customer Name", "Lead", "Client", "Name")) || titleParts[0] || "Viewing enquiry",
              property: text(pick(row, "Property", "Property Name", "Requested Property")) || titleParts.slice(1).join(" — ") || "Property to be confirmed",
              date: text(pick(row, "Requested Date", "Viewing Date", "Date")) || text(dateEntry?.[1]) || "Date pending",
              time: text(pick(row, "Requested Time", "Viewing Time", "Time")) || text(timeEntry?.[1]) || "Time pending",
              status: (() => { const raw = text(pick(row, "Viewing Status", "Status")).trim(); const normalized = raw.toLowerCase(); return !raw || normalized === "pending" || normalized.includes("awaiting") ? "Pending Approval" : normalized.includes("declin") || normalized.includes("reject") ? "Rejected" : normalized.includes("approv") || normalized.includes("confirm") ? "Approved" : raw; })(),
              assignedAgentId: Array.isArray(pick(row, "AssignedAgent", "Assigned Agent", "Agent")) ? String((pick(row, "AssignedAgent", "Assigned Agent", "Agent") as string[])[0] || "") : "",
            };
          }));
        }
        setCrmError("");
      } catch (error) {
        if (!cancelled) setCrmError(error instanceof Error ? error.message : "Notion connection failed.");
      } finally {
        if (!cancelled) setCrmLoading(false);
      }
    }
    loadCrm();
    return () => { cancelled = true; };
  }, []);
  const filteredLeads = useMemo(() => leads.filter(l => [l.name,l.email,l.interest,l.source].join(" ").toLowerCase().includes(search.toLowerCase())), [leads, search]);
  const activeProperties = properties.filter(property => property.status.toLowerCase() !== "archived");
  const archivedProperties = properties.filter(property => property.status.toLowerCase() === "archived");
  const displayedProperties = showArchivedProperties ? archivedProperties : activeProperties;
  const pendingLeads = leads.filter(lead => lead.status === "Pending Approval").length;
  const availableProperties = activeProperties.filter(property => property.status.toLowerCase() === "available").length;
  const pendingViewings = viewings.filter(viewing => viewing.status === "Pending Approval").length;

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notifications = [
    ...leads.filter(lead => lead.status === "Pending Approval").map(lead => ({
      id: "lead-" + lead.id, kind: "lead" as const, title: "Lead approval required",
      detail: lead.name + " · " + lead.interest, date: lead.created,
    })),
    ...viewings.filter(viewing => viewing.status === "Pending Approval").map(viewing => ({
      id: "viewing-" + viewing.id, kind: "viewing" as const, title: "Viewing approval required",
      detail: viewing.name + " · " + viewing.property, date: viewing.date + " · " + viewing.time,
    })),
    ...leads.filter(lead => lead.followUpDate && lead.status !== "Rejected" && new Date(lead.followUpDate + "T23:59:59").getTime() < Date.now()).map(lead => ({
      id: "followup-" + lead.id, kind: "followup" as const, title: "Lead follow-up overdue",
      detail: lead.name + " · Follow-up due " + new Date(lead.followUpDate + "T00:00:00").toLocaleDateString(),
      date: lead.followUpDate,
    })),
  ];
  const approvedViewings = viewings.filter(viewing => viewing.status === "Approved").length;
  const recommendedLead = leads.find(lead => lead.status !== "Rejected" && !lead.assignedAgentId);
  const recommendedAgent = agents
    .filter(agent => agent.active && !["unavailable", "off duty", "inactive", "on leave"].includes(agent.availability.toLowerCase()))
    .map(agent => ({ ...agent, workload: leads.filter(item => item.assignedAgentId === agent.id).length + properties.filter(item => item.assignedAgentId === agent.id).length + viewings.filter(item => item.assignedAgentId === agent.id).length }))
    .sort((a, b) => a.workload - b.workload || a.name.localeCompare(b.name))[0];

  const stats = [
    { label: "Total leads", value: String(leads.length), detail: `${pendingLeads} awaiting review`, icon: Users },
    { label: "Available properties", value: String(availableProperties), detail: `${activeProperties.length} active listings · ${archivedProperties.length} archived`, icon: Building2 },
    { label: "Pending lead approvals", value: String(pendingLeads), detail: "Require admin review", icon: ShieldCheck },
    { label: "Viewing requests", value: String(viewings.length), detail: `${approvedViewings} approved · ${pendingViewings} pending`, icon: CalendarDays },
  ];

  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState("");
  const [leadDraft, setLeadDraft] = useState<LeadDraft | null>(null);
  const [leadDraftSaving, setLeadDraftSaving] = useState(false);
  const [leadDraftStatus, setLeadDraftStatus] = useState("");

  async function sendMessage() {
    const trimmed = chatInput.trim();
    if (!trimmed || assistantLoading) return;
    const history = messages.slice(-8).map(item => ({ role: item.role, text: item.text }));
    setMessages(prev => [...prev, { role: "user", text: trimmed }]);
    setChatInput("");
    setAssistantLoading(true);
    setAssistantError("");
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, history }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The AI assistant could not respond.");
      setMessages(prev => [...prev, { role: "assistant", text: data.answer }]);
      setLeadDraft(data.leadDraft && typeof data.leadDraft === "object" ? data.leadDraft as LeadDraft : null);
      setLeadDraftStatus("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong. Please try again.";
      setAssistantError(message);
      setMessages(prev => [...prev, { role: "assistant", text: "I couldn't complete that request just now. Please try again in a moment." }]);
    } finally {
      setAssistantLoading(false);
    }
  }
  async function saveAssistantLead() {
    if (!leadDraft || leadDraftSaving) return;
    setLeadDraftSaving(true);
    setLeadDraftStatus("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...leadDraft, source: "AI Assistant" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save lead to Notion.");
      setLeads(prev => [{ ...leadDraft, id: data.id || Date.now(), followUpDate: data.followUpDate || "", status: "Pending Approval", source: "AI Assistant", created: "Just now" }, ...prev]);
      setLeadDraft(null);
      setLeadDraftStatus("Enquiry submitted. It is now awaiting admin review.");
    } catch (error) {
      setLeadDraftStatus(error instanceof Error ? error.message : "Could not save lead.");
    } finally {
      setLeadDraftSaving(false);
    }
  }


  function openPropertyEditor(property?: Property) {
    setEditingProperty(property || null);
    setPropertyError("");
    setPropertyForm(property ? {
      name: property.name, location: property.location,
      price: property.price.replace(/[^0-9.]/g, ""),
      beds: String(property.beds), baths: String(property.baths),
      area: property.area.replace(/[^0-9.]/g, ""), status: property.status,
      propertyType: property.propertyType || "Apartment", description: property.description || ""
    } : { name: "", location: "", price: "", beds: "0", baths: "0", area: "", status: "Available", propertyType: "Apartment", description: "" });
    setPropertyModal(true);
  }

  async function saveProperty(e: React.FormEvent) {
    e.preventDefault();
    if (propertySaving) return;
    setPropertySaving(true); setPropertyError("");
    try {
      const response = await fetch("/api/properties", {
        method: editingProperty ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...propertyForm, id: editingProperty?.id, price: Number(propertyForm.price), beds: Number(propertyForm.beds), baths: Number(propertyForm.baths), area: Number(propertyForm.area) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save property.");
      setPropertyModal(false);
      const refresh = await fetch("/api/crm", { cache: "no-store" });
      const crm = await refresh.json();
      if (refresh.ok && Array.isArray(crm.properties)) {
        setProperties(crm.properties.map((row: Record<string, unknown>, index: number) => {
          const get = (...keys: string[]) => { for (const key of keys) if (row[key] != null) return row[key]; return ""; };
          return { id: String(row.id || index + 1), name: String(get("Property Name", "Name", "Title") || "Unnamed property"), location: String(get("Location") || "Location not specified"), price: get("Price") !== "" ? "GH₵ " + Number(get("Price")).toLocaleString() : "Price on request", beds: Number(get("Bedrooms") || 0), baths: Number(get("Bathrooms") || 0), area: get("Area (m²)") ? String(get("Area (m²)")) + " m²" : "", status: String(get("Status") || "Unlisted"), propertyType: String(get("Property Type") || "Apartment"), description: String(get("Description") || ""), tone: ["from-amber-100 to-orange-200", "from-slate-200 to-slate-300", "from-emerald-100 to-teal-200"][index % 3] };
        }));
      }
    } catch (error) {
      setPropertyError(error instanceof Error ? error.message : "Could not save property.");
    } finally { setPropertySaving(false); }
  }

  async function archiveProperty(property: Property) {
    if (!window.confirm('Move "' + property.name + '" to Archived Properties?')) return;
    setPropertyActionBusy(property.id); setPropertyError("");
    try {
      const response = await fetch("/api/properties", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: property.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not archive property.");
      setProperties(prev => prev.map(item => item.id === property.id ? { ...item, status: "Archived" } : item));
    } catch (error) { setPropertyError(error instanceof Error ? error.message : "Could not archive property."); }
    finally { setPropertyActionBusy(null); }
  }

  async function restoreProperty(property: Property) {
    setPropertyActionBusy(property.id); setPropertyError("");
    try {
      const response = await fetch("/api/properties", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: property.id, status: "Available" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not restore property.");
      setProperties(prev => prev.map(item => item.id === property.id ? { ...item, status: "Available" } : item));
    } catch (error) { setPropertyError(error instanceof Error ? error.message : "Could not restore property."); }
    finally { setPropertyActionBusy(null); }
  }

  function openAgentEditor(agent?: Agent) {
    setEditingAgent(agent || null);
    setAgentForm(agent ? { name: agent.name, email: agent.email, phone: agent.phone, role: agent.role, location: agent.location, availability: agent.availability, specialization: agent.specialization, active: agent.active } : { name: "", email: "", phone: "", role: "Sales Agent", location: "", availability: "Available", specialization: "", active: true });
    setAgentError("");
    setAgentModal(true);
  }

  async function saveAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!agentForm.name.trim() || agentSaving) return;
    setAgentSaving(true); setAgentError("");
    try {
      const response = await fetch("/api/agents", { method: editingAgent ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...agentForm, id: editingAgent?.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save agent.");
      const refresh = await fetch("/api/crm", { cache: "no-store" });
      const crm = await refresh.json();
      if (!refresh.ok || !Array.isArray(crm.agents)) throw new Error("Saved, but could not refresh the agent directory. Reload the page.");
      setAgents(crm.agents.map((row: Record<string, unknown>, index: number) => {
        const get = (...keys: string[]) => { for (const key of keys) if (row[key] != null) return row[key]; return ""; };
        return { id: String(row.id || index + 1), name: String(get("Agent Name", "Name", "Title") || "Unnamed agent"), email: String(get("Email") || ""), phone: String(get("Phone Number", "Phone") || ""), role: String(get("Role") || "Agent"), location: String(get("Assigned Locations") || ""), availability: String(get("Availability") || "Not specified"), active: Boolean(get("Active")), specialization: String(get("Specialization") || "") };
      }));
      setAgentModal(false); setEditingAgent(null);
      setAgentForm({ name: "", email: "", phone: "", role: "Sales Agent", location: "", availability: "Available", specialization: "", active: true });
    } catch (error) { setAgentError(error instanceof Error ? error.message : "Could not save agent."); }
    finally { setAgentSaving(false); }
  }

  async function assignAgent(entity: "property" | "lead" | "viewing", recordId: string | number, agentId: string) {
    const previous = entity === "property"
      ? properties.find(item => item.id === recordId)?.assignedAgentId || ""
      : entity === "lead"
        ? leads.find(item => item.id === recordId)?.assignedAgentId || ""
        : viewings.find(item => item.id === recordId)?.assignedAgentId || "";
    if (entity === "property") setProperties(prev => prev.map(item => item.id === recordId ? { ...item, assignedAgentId: agentId } : item));
    else if (entity === "lead") setLeads(prev => prev.map(item => item.id === recordId ? { ...item, assignedAgentId: agentId } : item));
    else setViewings(prev => prev.map(item => item.id === recordId ? { ...item, assignedAgentId: agentId } : item));
    try {
      const response = await fetch("/api/assignments", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity, recordId, agentId: agentId || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not assign agent.");
    } catch (error) {
      if (entity === "property") setProperties(prev => prev.map(item => item.id === recordId ? { ...item, assignedAgentId: previous } : item));
      else if (entity === "lead") setLeads(prev => prev.map(item => item.id === recordId ? { ...item, assignedAgentId: previous } : item));
      else setViewings(prev => prev.map(item => item.id === recordId ? { ...item, assignedAgentId: previous } : item));
      window.alert(error instanceof Error ? error.message : "Could not assign agent.");
    }
  }

  async function createViewing(e: React.FormEvent) {
    e.preventDefault();
    if (!viewingForm.name.trim() || !viewingForm.property.trim() || !viewingForm.date || !viewingForm.time || viewingSaving) return;
    setViewingSaving(true); setViewingError("");
    try {
      const response=await fetch("/api/viewings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(viewingForm)});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || "Could not create viewing request.");
      setViewings(prev=>[{id:data.id,name:viewingForm.name,property:viewingForm.property,date:viewingForm.date,time:viewingForm.time,status:"Pending Approval",assignedAgentId:data.assignedAgentId || undefined},...prev]);
      setViewingNotice(data.assignmentReason || "Viewing request saved. Please review the agent assignment.");
      setViewingForm({name:"",property:"",date:"",time:""});
    } catch(error){setViewingError(error instanceof Error?error.message:"Could not create viewing request.");}
    finally{setViewingSaving(false);}
  }
  async function reviewViewing(viewing: typeof viewings[number], status:"Approved"|"Rejected") {
    if(viewingActionBusy!==null)return;
    setViewingActionBusy(viewing.id);setViewingError("");
    try{
      const response=await fetch("/api/viewings",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:viewing.id,status})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error || "Could not update viewing.");
      setViewings(prev=>prev.map(item=>item.id===viewing.id?{...item,status}:item));
    }catch(error){setViewingError(error instanceof Error?error.message:"Could not update viewing.");}
    finally{setViewingActionBusy(null);}
  }

  async function rescheduleLeadFollowUp(lead: Lead) {
    if (leadActionBusy !== null) return;
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 1);
    const followUpDate = nextDate.toISOString().slice(0, 10);
    setLeadActionBusy(lead.id);
    setLeadActionError("");
    try {
      const response = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, followUpDate }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not reschedule this follow-up.");
      setLeads(previous => previous.map(item => item.id === lead.id ? { ...item, followUpDate } : item));
    } catch (error) {
      setLeadActionError(error instanceof Error ? error.message : "Could not reschedule follow-up.");
    } finally {
      setLeadActionBusy(null);
    }
  }

  async function updateLeadStatus(lead: Lead, status: "Approved" | "Rejected") {
    if (leadActionBusy !== null) return;
    setLeadActionBusy(lead.id);
    setLeadActionError("");
    try {
      const response = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update lead status.");
      setLeads(prev => prev.map(item => item.id === lead.id ? { ...item, status } : item));
    } catch (error) {
      setLeadActionError(error instanceof Error ? error.message : "Could not update lead.");
    } finally {
      setLeadActionBusy(null);
    }
  }

  async function addLead(e: React.FormEvent) {
    e.preventDefault();
    if (!leadForm.name.trim() || leadSaving) return;
    setLeadSaving(true);
    setLeadError("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...leadForm, source: "Website" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save lead to Notion.");
      setLeads(prev => [{ ...leadForm, id: data.id || Date.now(), followUpDate: data.followUpDate || "", status: "Pending Approval", source: "Website", created: "Just now" }, ...prev]);
      setLeadForm({ name: "", email: "", phone: "", interest: "", budget: "" });
      setShowLeadModal(false);
    } catch (error) {
      setLeadError(error instanceof Error ? error.message : "Could not save lead.");
    } finally {
      setLeadSaving(false);
    }
  }

  async function approveSuggestedAssignment() {
    if (!recommendedLead || !recommendedAgent || suggestedActionBusy) return;
    setSuggestedActionBusy(true);
    setSuggestedActionMessage("");
    try {
      const response = await fetch("/api/assignments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "lead", recordId: recommendedLead.id, agentId: recommendedAgent.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not assign this lead.");
      setLeads(previous => previous.map(lead => lead.id === recommendedLead.id ? { ...lead, assignedAgentId: recommendedAgent.id } : lead));
      setSuggestedActionMessage(`${recommendedLead.name} has been assigned to ${recommendedAgent.name}.`);
    } catch (error) {
      setSuggestedActionMessage(error instanceof Error ? error.message : "The assignment could not be completed.");
    } finally {
      setSuggestedActionBusy(false);
    }
  }

  async function askRevoIntelligence(question: string) {
    const prompt = question.trim();
    if (!prompt || intelligenceLoading) return;
    setIntelligenceLoading(true);
    setIntelligenceError("");
    setIntelligenceAnswer("");
    try {
      const response = await fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: prompt,
          currentPage: active,
          metrics: {
            totalLeads: leads.length,
            pendingLeadApprovals: pendingLeads,
            availableProperties,
            activeProperties: activeProperties.length,
            totalViewings: viewings.length,
            pendingViewingApprovals: pendingViewings,
            approvedViewings,
            overdueFollowUps: leads.filter(lead => lead.followUpDate && lead.status !== "Rejected" && new Date(lead.followUpDate + "T23:59:59").getTime() < Date.now()).length,
          },
          leads: leads.map(({ name, interest, status, source, followUpDate, assignedAgentId }) => ({ name, interest, status, source, followUpDate, assignedAgentId })),
          properties: properties.map(({ name, location, price, status, propertyType, assignedAgentId }) => ({ name, location, price, status, propertyType, assignedAgentId })),
          viewings: viewings.map(({ name, property, date, time, status, assignedAgentId }) => ({ name, property, date, time, status, assignedAgentId })),
          agents: agents.map(({ name, role, availability, active, specialization }) => ({ name, role, availability, active, specialization })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "RevoEstate Intelligence could not respond.");
      setIntelligenceAnswer(data.answer || "No analysis was returned.");
      if (prompt.toLowerCase().includes("daily") || prompt.toLowerCase().includes("briefing")) setBriefing(data.answer || "");
    } catch (error) {
      setIntelligenceError(error instanceof Error ? error.message : "Unable to generate intelligence.");
    } finally {
      setIntelligenceLoading(false);
    }
  }

  return <div className="min-h-screen bg-slate-50">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-slate-200 bg-white lg:block">
      <div className="flex h-20 items-center gap-3 border-b border-slate-100 px-7"><div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-300 bg-slate-900 text-lg font-semibold text-amber-300">R</div><div><div className="font-semibold tracking-tight text-slate-900">Revo<span className="text-amber-600">Estate</span></div><div className="text-[10px] font-medium tracking-[.14em] text-slate-400">INTELLIGENT PROPERTY OPERATIONS</div></div></div>
      <div className="px-4 pt-7"><div className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400">Workspace</div>{navItems.map(item => { const Icon=item.icon; return <button key={item.key} onClick={()=>setActive(item.key)} className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${active===item.key?"bg-slate-900 text-white shadow-sm":"text-slate-500 hover:bg-slate-100 hover:text-slate-900"}`}><Icon size={18}/>{item.key}</button>})}</div>
      <div className="absolute bottom-5 left-4 right-4 rounded-2xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck size={16} className="text-emerald-600"/> Workspace overview</div><p className="mt-1 text-xs leading-5 text-slate-500">Your team’s enquiries, listings and viewing pipeline in one place.</p></div>
    </aside>
    {mobileNavOpen && <div className="fixed inset-0 z-[70] lg:hidden">
      <button type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} className="absolute inset-0 bg-slate-950/50"/>
      <aside className="absolute inset-y-0 left-0 flex w-[min(82vw,18rem)] flex-col border-r border-slate-200 bg-white shadow-2xl">
        <div className="flex h-20 items-center justify-between gap-3 border-b border-slate-100 px-5"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-300 bg-slate-900 text-lg font-semibold text-amber-300">R</div><div><div className="font-semibold tracking-tight text-slate-900">Revo<span className="text-amber-600">Estate</span></div><div className="text-[10px] font-medium tracking-[.14em] text-slate-400">INTELLIGENT PROPERTY OPERATIONS</div></div></div><button type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={19}/></button></div>
        <nav className="flex-1 overflow-y-auto px-4 pt-6"><div className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400">Workspace</div>{navItems.map(item => { const Icon=item.icon; return <button key={item.key} onClick={()=>{setActive(item.key);setMobileNavOpen(false);}} className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${active===item.key?"bg-slate-900 text-white shadow-sm":"text-slate-500 hover:bg-slate-100 hover:text-slate-900"}`}><Icon size={18}/>{item.key}</button>})}</nav>
        <div className="m-4 rounded-2xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck size={16} className="text-emerald-600"/> Workspace overview</div><p className="mt-1 text-xs leading-5 text-slate-500">Your team’s enquiries, listings and viewing pipeline in one place.</p></div>
      </aside>
    </div>}
    <main className="lg:pl-64">
      <header className="sticky top-0 z-30 flex min-h-20 flex-wrap items-center justify-between gap-y-2 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-5 md:px-9">
        <div className="flex min-w-0 flex-1 items-center gap-3"><button type="button" aria-label="Open navigation menu" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(true)} className="shrink-0 rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 lg:hidden"><Menu size={19}/></button><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400 sm:text-xs"><span>Workspace / {active}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${crmLoading ? "bg-amber-50 text-amber-700" : crmError ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{crmLoading ? "Connecting CRM…" : crmError ? "CRM connection issue" : "Notion CRM connected"}</span></div><h1 className="mt-1 truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">{active==="Overview"?"Good morning, Derrick":active}</h1></div></div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3"><div className="relative"><button aria-label="Open notifications" aria-expanded={notificationsOpen} onClick={()=>setNotificationsOpen(value=>!value)} className="relative rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50"><Bell size={18}/>{notifications.length>0&&<span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white">{notifications.length>9?"9+":notifications.length}</span>}</button>{notificationsOpen&&<div className="absolute right-0 top-12 z-40 w-[min(90vw,380px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"><div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><div><h3 className="text-sm font-semibold text-slate-900">Notifications</h3><p className="text-xs text-slate-400">{notifications.length} items need attention</p></div><button onClick={()=>setNotificationsOpen(false)} aria-label="Close notifications" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={16}/></button></div><div className="max-h-[min(65vh,420px)] overflow-y-auto">{notifications.length===0?<p className="p-5 text-sm text-slate-500">You’re all caught up. No pending approvals or overdue follow-ups.</p>:notifications.map(item=><button key={item.id} onClick={()=>{setActive(item.kind==="viewing"?"Viewings":"Leads");setNotificationsOpen(false);}} className="block w-full border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50"><div className="flex items-start gap-3"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${item.kind==="followup"?"bg-rose-500":"bg-amber-500"}`}/><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-slate-800">{item.title}</span><span className="mt-0.5 block text-xs text-slate-500">{item.detail}</span><span className="mt-1 block text-[11px] text-slate-400">{item.date}</span></span><ChevronRight size={15} className="mt-1 shrink-0 text-slate-300"/></div></button>)}</div></div>}</div><div className="hidden h-8 w-px bg-slate-200 sm:block"/><div className="relative"><button type="button" aria-label="Open profile menu" aria-expanded={profileMenuOpen} onClick={()=>setProfileMenuOpen(value=>!value)} className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-300"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800">DF</span><span className="hidden text-left sm:block"><span className="block text-sm font-medium text-slate-800">Derrick Frimpong</span><span className="block text-xs text-slate-400">Administrator</span></span><ChevronDown size={15} className="text-slate-400"/></button>{profileMenuOpen&&<div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xl"><div className="border-b border-slate-100 px-3 py-2"><p className="text-sm font-semibold text-slate-900">Derrick Frimpong</p><p className="text-xs text-slate-500">Administrator · Demo workspace</p></div><button onClick={()=>{setProfileOpen(true);setProfileMenuOpen(false);}} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"><Users size={16}/> Profile</button><button onClick={()=>{setSettingsOpen(true);setProfileMenuOpen(false);}} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"><Settings size={16}/> Settings</button></div>}</div></div>
      </header>
      <div className="mx-auto max-w-[1500px] px-4 pb-[calc(env(safe-area-inset-bottom)+6.5rem)] pt-5 sm:px-5 md:p-9">
        {active==="Overview" && <div className="space-y-7">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><h2 className="text-2xl font-semibold tracking-tight">Your property operations at a glance</h2><p className="mt-1 text-sm text-slate-500">A clear view of leads, listings and upcoming viewings.</p></div><button onClick={()=>setShowLeadModal(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700"><Plus size={17}/> Add new lead</button></div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map((s,i)=>{const Icon=s.icon;return <div key={s.label} className={`rounded-2xl border border-slate-200 bg-white ${compactDashboard?"p-4":"p-4 sm:p-5"}`}><div className="flex items-center justify-between"><span className="text-sm text-slate-500">{s.label}</span><span className="rounded-lg bg-slate-50 p-2 text-slate-500"><Icon size={18}/></span></div><div className={`${compactDashboard?"mt-2":"mt-3 sm:mt-4"}`}><div className="text-3xl font-semibold tracking-tight">{s.value}</div><p className="mt-1.5 text-xs text-slate-500">{s.detail}</p></div></div>})}</div>
          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <section className="rounded-2xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 p-5"><div><h3 className="font-semibold">Recent enquiries</h3><p className="mt-1 text-xs text-slate-400">Latest customer activity</p></div><button onClick={()=>setActive("Leads")} className="text-sm font-medium text-emerald-700">View all</button></div><div className="divide-y divide-slate-100">{leads.slice(0,4).map(l=><div key={l.id} className="flex items-center justify-between gap-3 p-4"><div className="min-w-0"><div className="truncate text-sm font-medium">{l.name}</div><div className="mt-1 truncate text-xs text-slate-400">{l.interest}</div></div><div className="flex shrink-0 flex-col items-end gap-2"><StatusPill status={l.status}/><span className="text-[11px] text-slate-400">{l.created}</span></div></div>)}</div></section>
            <section className="rounded-2xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 p-5"><div><h3 className="font-semibold">Viewing pipeline</h3><p className="mt-1 text-xs text-slate-400">Upcoming property visits</p></div><CalendarDays size={18} className="text-slate-400"/></div><div className="space-y-4 p-5">{viewings.map(v=><div key={v.id} className="rounded-xl bg-slate-50 p-4"><div className="flex items-center justify-between"><span className="text-sm font-medium">{v.name}</span><span className="text-[11px] text-slate-500">{v.status}</span></div><div className="mt-1 text-xs text-slate-500">{v.property}</div><div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Clock3 size={14}/>{v.date} · {v.time}</div>{v.status==="Awaiting approval"&&<button onClick={()=>setViewings(prev=>prev.map(x=>x.id===v.id?{...x,status:"Confirmed"}:x))} className="mt-3 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white">Approve viewing</button>}</div>)}</div></section>
          </div>
          <section className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><div><h3 className="font-semibold">Featured properties</h3><p className="mt-1 text-xs text-slate-400">Selected listings from your portfolio</p></div><button onClick={()=>setActive("Properties")} className="text-sm font-medium text-emerald-700">Browse properties</button></div><div className="mt-4 grid gap-4 md:grid-cols-3">{properties.map(p=><div key={p.id} className="overflow-hidden rounded-xl border border-slate-100"><div className={`h-32 bg-gradient-to-br ${p.tone} p-4`}><div className="flex justify-end"><StatusPill status={p.status}/></div><Building2 size={35} className="mt-4 text-slate-600/50"/></div><div className="p-4"><div className="font-medium">{p.name}</div><div className="mt-1 flex items-center gap-1 text-xs text-slate-400"><MapPin size={12}/>{p.location}</div><div className="mt-3 font-semibold text-emerald-700">{p.price}</div><div className="mt-2 flex gap-3 text-xs text-slate-500"><span className="flex items-center gap-1"><BedDouble size={14}/>{p.beds} beds</span><span className="flex items-center gap-1"><Bath size={14}/>{p.baths} baths</span></div></div></div>)}</div></section>
        </div>}
        {active==="Intelligence" && <div className="space-y-6">
          <section className="overflow-hidden rounded-3xl bg-[#101C2C] p-7 text-white md:p-9">
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-xs font-semibold tracking-[.18em] text-[#C5A46D]"><Sparkles size={16}/> REVOESTATE INTELLIGENCE</div><span className="rounded-full border border-white/15 px-3 py-1 text-xs text-slate-300">Live CRM context</span></div>
            <h2 className="mt-5 max-w-2xl text-3xl font-semibold tracking-tight md:text-4xl">Understand your business. Know what needs attention.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">A clear operational briefing and an AI analyst grounded in your current properties, leads, agents and viewings.</p>
            <div className="mt-6 flex flex-wrap gap-3"><button onClick={()=>askRevoIntelligence("Prepare my daily business briefing. Summarise the current position and identify the most important priorities.")} disabled={intelligenceLoading || crmLoading} className="rounded-xl bg-[#C5A46D] px-4 py-3 text-sm font-semibold text-[#101C2C] disabled:opacity-50">{intelligenceLoading ? "Preparing…" : "Generate daily briefing"}</button><span className="self-center text-xs text-slate-400">Generated on request from current CRM records</span></div>
          </section>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[["Total leads",leads.length,"Across your CRM"],["Pending approvals",pendingLeads+pendingViewings,"Leads and viewings"],["Available properties",availableProperties,"Active listings"],["Overdue follow-ups",leads.filter(lead=>lead.followUpDate && lead.status!=="Rejected" && new Date(lead.followUpDate+"T23:59:59").getTime()<Date.now()).length,"Require attention"]].map(([label,value,detail])=><div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><div className="mt-3 text-3xl font-semibold tracking-tight text-[#101C2C]">{crmLoading?"—":value}</div><p className="mt-1 text-xs text-slate-400">{detail}</p></div>)}
          </section>
          <section className="grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
            <div className="rounded-2xl border border-slate-200 bg-white p-6"><div className="flex items-center gap-2"><div className="rounded-xl bg-[#F5F4F0] p-2 text-[#9B7848]"><Sparkles size={18}/></div><div><h3 className="font-semibold text-[#101C2C]">Ask RevoAI</h3><p className="text-xs text-slate-400">Business analyst and operational guide</p></div></div>
              <div className="mt-5 flex flex-wrap gap-2">{["Analyse my leads","Review agent workload","What needs attention?","Prepare daily report"].map(prompt=><button key={prompt} onClick={()=>{setIntelligenceQuestion(prompt);askRevoIntelligence(prompt);}} disabled={intelligenceLoading||crmLoading} className="rounded-full border border-slate-200 px-3 py-2 text-xs text-slate-600 transition hover:border-[#C5A46D] hover:bg-[#F5F4F0]">{prompt}</button>)}</div>
              <form onSubmit={event=>{event.preventDefault();askRevoIntelligence(intelligenceQuestion);}} className="mt-5 flex gap-2"><input value={intelligenceQuestion} onChange={event=>setIntelligenceQuestion(event.target.value)} placeholder="Ask about performance, workload or priorities…" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#C5A46D]"/><button disabled={intelligenceLoading||!intelligenceQuestion.trim()} className="rounded-xl bg-[#101C2C] px-4 text-sm font-medium text-white disabled:opacity-50">{intelligenceLoading?"…":"Ask"}</button></form>
              {intelligenceError&&<p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{intelligenceError}</p>}
              {intelligenceLoading&&<p className="mt-4 text-sm text-slate-400">Reviewing current CRM information…</p>}
              {intelligenceAnswer&&<div className="mt-5 rounded-2xl bg-[#F5F4F0] p-5 text-sm leading-7 text-slate-700">{renderAssistantText(intelligenceAnswer)}</div>}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="font-semibold text-[#101C2C]">Operational priorities</h3><p className="mt-1 text-xs text-slate-400">Based on current CRM records</p><div className="mt-5 space-y-4">
              {[{title:"Review pending lead approvals",count:pendingLeads,detail:"New enquiries waiting for a decision",target:"Leads"},{title:"Review viewing requests",count:pendingViewings,detail:"Viewing requests awaiting approval",target:"Viewings"},{title:"Complete overdue follow-ups",count:leads.filter(lead=>lead.followUpDate && lead.status!=="Rejected" && new Date(lead.followUpDate+"T23:59:59").getTime()<Date.now()).length,detail:"Leads with a follow-up date in the past",target:"Leads"}].map(item=><button key={item.title} onClick={()=>setActive(item.target)} className="flex w-full items-center justify-between gap-3 border-b border-slate-100 pb-4 text-left last:border-0 last:pb-0"><span><span className="block text-sm font-medium text-slate-800">{item.title}</span><span className="mt-1 block text-xs text-slate-400">{item.detail}</span></span><span className="rounded-lg bg-[#F5F4F0] px-3 py-2 text-sm font-semibold text-[#8B6B40]">{crmLoading?"—":item.count}</span></button>)}
            </div><div className="mt-5 rounded-2xl border border-[#C5A46D]/40 bg-[#F5F4F0] p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8B6B40]"><ShieldCheck size={15}/> Manager approval action</div><h4 className="mt-2 text-sm font-semibold text-[#101C2C]">Suggested lead assignment</h4>{recommendedLead && recommendedAgent ? <><p className="mt-2 text-sm leading-6 text-slate-600">Assign <strong>{recommendedLead.name}</strong> to <strong>{recommendedAgent.name}</strong>, who currently has the lowest recorded workload among available agents.</p><p className="mt-1 text-xs text-slate-400">Lead: {recommendedLead.interest} · Agent workload: {recommendedAgent.workload} assigned records</p><button onClick={approveSuggestedAssignment} disabled={suggestedActionBusy} className="mt-3 rounded-xl bg-[#101C2C] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{suggestedActionBusy ? "Applying assignment…" : "Approve and assign lead"}</button></> : <p className="mt-2 text-sm text-slate-500">No unassigned leads with an eligible agent are currently available for this suggestion.</p>}{suggestedActionMessage && <p role="status" className="mt-3 rounded-lg bg-white p-3 text-xs text-slate-700">{suggestedActionMessage}</p>}</div><p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-400">RevoAI explains and recommends. This action requires your approval before the CRM record is changed.</p></div>
          </section>
        </div>}
        {active==="AI Assistant" && <div className="mx-auto max-w-4xl"><div className="mb-5 rounded-2xl bg-slate-900 p-6 text-white"><div className="flex items-center gap-2 text-emerald-300"><Sparkles size={18}/> REVOAI ASSISTANT</div><h2 className="mt-3 text-2xl font-semibold">Your real estate operations copilot</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Qualify enquiries, identify matching properties and coordinate viewings through one intelligent workspace.</p></div><div className="flex h-[520px] flex-col rounded-2xl border border-slate-200 bg-white"><div className="flex items-center gap-3 border-b border-slate-100 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Sparkles size={20}/></div><div><div className="text-sm font-semibold">RevoAI Agent</div><div className="flex items-center gap-1 text-xs text-emerald-600"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500"/> Gemini AI · live property context</div></div></div><div className="flex-1 space-y-4 overflow-y-auto p-5">{messages.map((m,i)=><div key={i} className={`flex ${m.role==="user"?"justify-end":"justify-start"}`}><div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-6 ${m.role==="user"?"bg-slate-900 text-white":"bg-slate-100 text-slate-700"}`}>{m.role === "assistant" ? renderAssistantText(m.text) : m.text}</div></div>)}</div>{leadDraft && <div className="mx-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><Check size={16}/> Lead ready for your review</div><p className="mt-1 text-xs text-emerald-800">Submit this enquiry for admin review. It will not be approved automatically.</p><div className="mt-3 space-y-1 text-sm text-slate-700"><div><span className="font-medium">Name:</span> {leadDraft.name}</div>{leadDraft.email && <div><span className="font-medium">Email:</span> {leadDraft.email}</div>}{leadDraft.phone && <div><span className="font-medium">Phone:</span> {leadDraft.phone}</div>}<div><span className="font-medium">Interest:</span> {leadDraft.interest}</div>{leadDraft.budget && <div><span className="font-medium">Budget:</span> {leadDraft.budget}</div>}</div><div className="mt-3 flex flex-wrap gap-2"><button onClick={saveAssistantLead} disabled={leadDraftSaving} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">{leadDraftSaving ? "Submitting…" : "Submit Enquiry"}</button><button onClick={()=>setLeadDraft(null)} disabled={leadDraftSaving} className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-900">Discard</button></div></div>}{leadDraftStatus && <p className="px-5 text-xs text-emerald-700">{leadDraftStatus}</p>}{assistantLoading && <div className="flex justify-start"><div className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-500">Checking live listings and thinking…</div></div>}{assistantError && <p className="px-5 pb-2 text-xs text-rose-600">{assistantError}</p>}<div className="border-t border-slate-100 p-4"><div className="flex gap-2"><input value={chatInput} onChange={e=>setChatInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendMessage()} placeholder="Ask about a lead, property or viewing..." className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500"/><button onClick={sendMessage} disabled={assistantLoading || !chatInput.trim()} className="rounded-xl bg-slate-900 px-4 text-white disabled:opacity-50"><Send size={18}/></button></div><p className="mt-2 text-center text-[11px] text-slate-400">Answers are generated by Gemini using current property records from Notion.</p></div></div></div>}
        {active==="Leads" && <section className="rounded-2xl border border-slate-200 bg-white"><div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center"><div><h2 className="font-semibold">Lead management</h2><p className="mt-1 text-xs text-slate-400">Manage and track potential buyers and tenants.</p></div><button onClick={()=>setShowLeadModal(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white"><Plus size={16}/> Add lead</button></div>{leadActionError && <p className="mx-5 mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{leadActionError}</p>}<div className="flex items-center gap-2 border-b border-slate-100 p-4"><Search size={17} className="text-slate-400"/><input value={search} onChange={e=>setSearch(e.target.value)} className="w-full text-sm outline-none" placeholder="Search leads by name, email or interest..."/></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400"><tr>{["Name","Interest","Budget","Source","Assigned agent","Status","Next follow-up","Added","Admin action"].map(x=><th key={x} className="px-5 py-3 font-medium">{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{filteredLeads.map(l=><tr key={l.id}><td className="px-5 py-4"><div className="font-medium">{l.name}</div><div className="mt-1 text-xs text-slate-400">{l.email}</div></td><td className="px-5 py-4 text-slate-600">{l.interest}</td><td className="px-5 py-4">{l.budget}</td><td className="px-5 py-4 text-slate-500">{l.source}</td><td className="px-5 py-4"><select aria-label={"Assign agent to " + l.name} value={l.assignedAgentId || ""} onChange={e=>assignAgent("lead",l.id,e.target.value)} className="max-w-40 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"><option value="">Unassigned</option>{agents.map(agent=><option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></td><td className="px-5 py-4"><StatusPill status={l.status}/></td><td className="px-5 py-4 text-xs">{l.followUpDate ? <><span className={new Date(l.followUpDate + "T23:59:59").getTime() < Date.now() ? "font-medium text-rose-600" : "text-slate-500"}>{new Date(l.followUpDate + "T00:00:00").toLocaleDateString()} · {new Date(l.followUpDate + "T23:59:59").getTime() < Date.now() ? "Overdue" : "Scheduled"}</span><button disabled={leadActionBusy===l.id} onClick={()=>rescheduleLeadFollowUp(l)} className="mt-2 block rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-[#C5A46D] disabled:opacity-50">{leadActionBusy===l.id?"Saving…":"Reschedule +1 day"}</button></> : <><span className="text-slate-400">Not set</span><button disabled={leadActionBusy===l.id} onClick={()=>rescheduleLeadFollowUp(l)} className="mt-2 block rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-[#C5A46D] disabled:opacity-50">{leadActionBusy===l.id?"Saving…":"Set for tomorrow"}</button></>}</td><td className="px-5 py-4 text-slate-400">{l.created}</td><td className="px-5 py-4"><div className="flex gap-2">{l.status === "Pending Approval" && <><button disabled={leadActionBusy === l.id} onClick={() => updateLeadStatus(l, "Approved")} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{leadActionBusy === l.id ? "Updating…" : "Approve"}</button><button disabled={leadActionBusy === l.id} onClick={() => updateLeadStatus(l, "Rejected")} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Reject</button></>}{l.status !== "Pending Approval" && <span className="text-xs text-slate-400">Reviewed</span>}</div></td></tr>)}</tbody></table></div></section>}
        {active==="Properties" && <div><div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-2xl font-semibold">Property portfolio</h2><p className="mt-1 text-sm text-slate-500">Manage listings stored in your Notion CRM.</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>setShowArchivedProperties(value=>!value)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700">{showArchivedProperties ? "Active properties" : `Archived (${archivedProperties.length})`}</button>{!showArchivedProperties && <button onClick={()=>openPropertyEditor()} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white"><Plus size={16}/> Add property</button>}</div></div>{propertyError && <p className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{propertyError}</p>}{displayedProperties.length===0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{showArchivedProperties ? "No archived properties." : "No active properties yet."}</div>}<div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{displayedProperties.map(p=><article key={p.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className={`h-40 bg-gradient-to-br ${p.tone} p-5`}><div className="flex justify-between"><StatusPill status={p.status}/><div className="flex gap-2">{showArchivedProperties ? <button disabled={propertyActionBusy===p.id} onClick={()=>restoreProperty(p)} className="rounded-lg bg-white/90 px-3 py-1.5 text-xs font-medium text-emerald-700 disabled:opacity-50">{propertyActionBusy===p.id?"Restoring…":"Restore"}</button> : <><button onClick={()=>openPropertyEditor(p)} className="rounded-lg bg-white/80 px-3 py-1.5 text-xs">Edit</button><button disabled={propertyActionBusy===p.id} onClick={()=>archiveProperty(p)} className="rounded-lg bg-white/80 px-3 py-1.5 text-xs text-rose-700 disabled:opacity-50">{propertyActionBusy===p.id?"Archiving…":"Archive"}</button></>}</div></div><Building2 size={48} className="mt-10 text-slate-600/40"/></div><div className="p-5"><h3 className="font-semibold">{p.name}</h3><p className="mt-1 flex items-center gap-1 text-sm text-slate-400"><MapPin size={14}/>{p.location}</p><div className="mt-4 text-xl font-semibold text-emerald-700">{p.price}</div><div className="mt-4 flex gap-5 border-t border-slate-100 pt-4 text-sm text-slate-500"><span className="flex items-center gap-2"><BedDouble size={16}/>{p.beds} bedrooms</span><span className="flex items-center gap-2"><Bath size={16}/>{p.baths} bathrooms</span></div><div className="mt-4"><label className="mb-1 block text-xs font-medium text-slate-500">Assigned agent</label><select aria-label={"Assign agent to " + p.name} value={p.assignedAgentId || ""} onChange={e=>assignAgent("property",p.id,e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">Unassigned</option>{agents.map(agent=><option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></div></div></article>)}</div></div>}
        {active==="Agents" && <div className="space-y-5"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-2xl font-semibold">Agent directory</h2><p className="mt-1 text-sm text-slate-500">Manage your real estate team and their coverage.</p></div><button onClick={()=>openAgentEditor()} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white"><Plus size={16}/> Add agent</button></div>{agentError && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{agentError}</p>}<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{agents.map(agent=><article key={agent.id} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="mb-3 flex justify-end"><button onClick={()=>openAgentEditor(agent)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700">Edit agent</button></div><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 font-semibold text-emerald-800">{agent.name.split(/\\s+/).map(part=>part[0]).slice(0,2).join("").toUpperCase()}</div><div><h3 className="font-semibold">{agent.name}</h3><p className="text-xs text-slate-500">{agent.role}</p></div></div><span className={`rounded-full px-2.5 py-1 text-xs ${agent.active?"bg-emerald-50 text-emerald-700":"bg-slate-100 text-slate-500"}`}>{agent.active?"Active":"Inactive"}</span></div><div className="mt-5 space-y-2 text-sm text-slate-600">{agent.email && <p>{agent.email}</p>}{agent.phone && <p>{agent.phone}</p>}{agent.location && <p><span className="font-medium">Coverage:</span> {agent.location}</p>}{agent.specialization && <p><span className="font-medium">Specialization:</span> {agent.specialization}</p>}<p><span className="font-medium">Availability:</span> {agent.availability}</p><div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center"><div><div className="text-lg font-semibold text-slate-900">{leads.filter(item=>item.assignedAgentId===agent.id).length}</div><div className="text-[11px] text-slate-400">Leads</div></div><div><div className="text-lg font-semibold text-slate-900">{properties.filter(item=>item.assignedAgentId===agent.id).length}</div><div className="text-[11px] text-slate-400">Properties</div></div><div><div className="text-lg font-semibold text-slate-900">{viewings.filter(item=>item.assignedAgentId===agent.id).length}</div><div className="text-[11px] text-slate-400">Viewings</div></div></div></div></article>)}</div>{agents.length===0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No agents found in your Notion database.</div>}</div>}
        {active==="Viewings" && <div className="space-y-5"><section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Create viewing request</h2><p className="mt-1 text-xs text-slate-400">Add a demo request for admin review.</p>{viewingNotice && <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{viewingNotice}</p>}<form onSubmit={createViewing} className="mt-4 grid gap-3 sm:grid-cols-2"><input required value={viewingForm.name} onChange={e=>setViewingForm(p=>({...p,name:e.target.value}))} placeholder="Customer name" className="rounded-xl border border-slate-200 px-3 py-3 text-sm"/><select required value={viewingForm.property} onChange={e=>setViewingForm(p=>({...p,property:e.target.value}))} className="rounded-xl border border-slate-200 px-3 py-3 text-sm"><option value="">Select property</option>{properties.map(p=><option key={p.id} value={p.name}>{p.name}</option>)}</select><input required type="date" value={viewingForm.date} onChange={e=>setViewingForm(p=>({...p,date:e.target.value}))} className="rounded-xl border border-slate-200 px-3 py-3 text-sm"/><input required type="time" value={viewingForm.time} onChange={e=>setViewingForm(p=>({...p,time:e.target.value}))} className="rounded-xl border border-slate-200 px-3 py-3 text-sm"/><div className="sm:col-span-2 flex items-center justify-between">{viewingError&&<p className="text-xs text-rose-600">{viewingError}</p>}<button disabled={viewingSaving} className="ml-auto rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{viewingSaving?"Submitting…":"Submit viewing request"}</button></div></form></section><section className="rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 p-5"><h2 className="font-semibold">Viewing requests</h2><p className="mt-1 text-xs text-slate-400">Review and approve proposed property visits.</p></div>{viewingError && <p className="mx-5 mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{viewingError}</p>}<div className="divide-y divide-slate-100">{viewings.length===0&&<p className="p-5 text-sm text-slate-400">No viewing requests have been submitted yet.</p>}{viewings.map(v=><div key={v.id} className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"><div><div className="font-medium">{v.name}</div><div className="mt-1 text-sm text-slate-500">{v.property}</div><div className="mt-2 text-xs text-slate-400">{v.date} · {v.time}</div></div><div className="flex flex-wrap items-center gap-2"><select aria-label={"Assign agent to viewing for " + v.name} value={v.assignedAgentId || ""} onChange={e=>assignAgent("viewing",v.id,e.target.value)} className="max-w-44 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"><option value="">Unassigned agent</option>{agents.map(agent=><option key={agent.id} value={agent.id}>{agent.name}</option>)}</select><StatusPill status={v.status}/>{v.status==="Pending Approval"&&<><button disabled={viewingActionBusy===v.id} onClick={()=>reviewViewing(v,"Approved")} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">Approve</button><button disabled={viewingActionBusy===v.id} onClick={()=>reviewViewing(v,"Rejected")} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">Reject</button></>}</div></div>)}</div></section></div>}
      </div>
    </main>
    {active!=="Intelligence" && active!=="AI Assistant" && <button onClick={()=>setRevoPanelOpen(open=>!open)} aria-expanded={revoPanelOpen} className="fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] right-4 z-40 inline-flex items-center gap-2 rounded-full border border-[#C5A46D]/50 bg-[#101C2C] px-3.5 py-3 text-xs font-semibold text-white shadow-xl transition hover:bg-[#1b3048] sm:bottom-6 sm:right-6 sm:px-4 sm:text-sm"><Sparkles size={17} className="text-[#C5A46D]"/> {revoPanelOpen ? "Close RevoAI" : "Ask RevoAI"}</button>}
    {revoPanelOpen && active!=="Intelligence" && active!=="AI Assistant" && <section aria-label="RevoAI assistant" className="fixed bottom-24 right-6 z-40 flex max-h-[min(620px,calc(100vh-8rem))] w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <div className="flex items-center justify-between bg-[#101C2C] px-5 py-4 text-white"><div className="flex items-center gap-3"><div className="rounded-xl border border-[#C5A46D]/40 bg-white/5 p-2 text-[#C5A46D]"><Sparkles size={18}/></div><div><h2 className="text-sm font-semibold">RevoAI</h2><p className="mt-0.5 text-[11px] text-slate-300">Context: {active}</p></div></div><button onClick={()=>setRevoPanelOpen(false)} aria-label="Close RevoAI" className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"><X size={17}/></button></div>
      <div className="min-h-32 flex-1 space-y-3 overflow-y-auto p-5">{!intelligenceAnswer && !intelligenceLoading && <div className="rounded-xl bg-[#F5F4F0] p-4 text-sm leading-6 text-slate-600">Ask about this workspace, your leads, properties, viewings or agent workload. RevoAI uses the latest CRM data loaded in this dashboard.</div>}{intelligenceLoading && <div className="flex items-center gap-2 text-sm text-slate-500"><span className="h-2 w-2 animate-pulse rounded-full bg-[#C5A46D]"/> RevoAI is analysing your CRM…</div>}{intelligenceError && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{intelligenceError}</p>}{intelligenceAnswer && <div className="text-sm text-slate-700">{renderAssistantText(intelligenceAnswer)}</div>}</div>
      <form onSubmit={event=>{event.preventDefault();askRevoIntelligence(intelligenceQuestion);}} className="flex gap-2 border-t border-slate-100 p-3"><input value={intelligenceQuestion} onChange={event=>setIntelligenceQuestion(event.target.value)} placeholder="Ask RevoAI…" aria-label="Ask RevoAI a question" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#C5A46D]"/><button disabled={intelligenceLoading||!intelligenceQuestion.trim()||crmLoading} className="rounded-xl bg-[#101C2C] px-4 text-sm font-medium text-white disabled:opacity-50">{intelligenceLoading?"…":"Ask"}</button></form>
    </section>}
    {profileOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4" onClick={()=>setProfileOpen(false)}><section role="dialog" aria-modal="true" aria-labelledby="profile-title" onClick={event=>event.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><h2 id="profile-title" className="text-lg font-semibold text-slate-900">Profile</h2><p className="mt-1 text-sm text-slate-500">Workspace administrator details</p></div><button onClick={()=>setProfileOpen(false)} aria-label="Close profile" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18}/></button></div><div className="mt-5 flex items-center gap-3 rounded-xl bg-slate-50 p-4"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-800">DF</div><div><p className="font-semibold text-slate-900">Derrick Frimpong</p><p className="text-sm text-slate-500">Administrator</p></div></div><div className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-4"><span className="text-slate-500">Workspace</span><span className="font-medium text-slate-800">RevoEstate Demo</span></div><div className="flex justify-between gap-4"><span className="text-slate-500">Account access</span><span className="font-medium text-amber-700">Demo profile</span></div></div><p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">This is a demonstration profile. Sign-in and account management are not enabled yet.</p><button onClick={()=>setProfileOpen(false)} className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white">Close</button></section></div>}
    {settingsOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4" onClick={()=>setSettingsOpen(false)}><section role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={event=>event.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><h2 id="settings-title" className="text-lg font-semibold text-slate-900">Settings</h2><p className="mt-1 text-sm text-slate-500">Adjust your dashboard experience.</p></div><button onClick={()=>setSettingsOpen(false)} aria-label="Close settings" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18}/></button></div><div className="mt-5 rounded-xl border border-slate-200 p-4"><div className="flex items-center justify-between gap-4"><div><p className="text-sm font-semibold text-slate-800">Compact dashboard cards</p><p className="mt-1 text-xs leading-5 text-slate-500">Reduce spacing in the Overview metrics to fit more on smaller screens.</p></div><button type="button" role="switch" aria-checked={compactDashboard} onClick={()=>setCompactDashboard(value=>!value)} className={`relative h-7 w-12 shrink-0 rounded-full transition ${compactDashboard?"bg-emerald-600":"bg-slate-300"}`}><span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${compactDashboard?"left-6":"left-1"}`}/></button></div></div><div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">Account security, password changes and team permissions will be available after authentication is implemented.</div><button onClick={()=>setSettingsOpen(false)} className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white">Done</button></section></div>}
    {agentModal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold">{editingAgent ? "Edit agent" : "Add agent"}</h2><p className="mt-1 text-xs text-slate-400">Save the team member to your Notion Agents database.</p></div><button onClick={()=>setAgentModal(false)} className="rounded-lg p-2 text-slate-400"><X size={18}/></button></div><form onSubmit={saveAgent} className="mt-5 grid gap-3 sm:grid-cols-2">{agentError && <p className="sm:col-span-2 text-sm text-rose-700">{agentError}</p>}<input required value={agentForm.name} onChange={e=>setAgentForm(p=>({...p,name:e.target.value}))} placeholder="Agent full name" className="rounded-xl border p-3 text-sm"/><input type="email" value={agentForm.email} onChange={e=>setAgentForm(p=>({...p,email:e.target.value}))} placeholder="Email address" className="rounded-xl border p-3 text-sm"/><input value={agentForm.phone} onChange={e=>setAgentForm(p=>({...p,phone:e.target.value}))} placeholder="Phone number" className="rounded-xl border p-3 text-sm"/><select value={agentForm.role} onChange={e=>setAgentForm(p=>({...p,role:e.target.value}))} className="rounded-xl border p-3 text-sm"><option>Sales Agent</option><option>Rental Agent</option><option>Property Manager</option><option>Senior Agent</option></select><input value={agentForm.location} onChange={e=>setAgentForm(p=>({...p,location:e.target.value}))} placeholder="Assigned locations" className="rounded-xl border p-3 text-sm"/><input value={agentForm.specialization} onChange={e=>setAgentForm(p=>({...p,specialization:e.target.value}))} placeholder="Specialization" className="rounded-xl border p-3 text-sm"/><select value={agentForm.availability} onChange={e=>setAgentForm(p=>({...p,availability:e.target.value}))} className="rounded-xl border p-3 text-sm"><option>Available</option><option>Busy</option><option>On Leave</option></select><label className="flex items-center gap-2 rounded-xl border p-3 text-sm"><input type="checkbox" checked={agentForm.active} onChange={e=>setAgentForm(p=>({...p,active:e.target.checked}))}/> Active agent</label><div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={()=>setAgentModal(false)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button><button disabled={agentSaving} className="rounded-xl bg-slate-900 px-4 py-2 text-sm text-white">{agentSaving?"Saving…":editingAgent?"Save changes":"Save agent"}</button></div></form></div></div>}
    {propertyModal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold">{editingProperty ? "Edit property" : "Add property"}</h2><p className="mt-1 text-xs text-slate-400">Saved directly to Notion.</p></div><button onClick={()=>setPropertyModal(false)} className="rounded-lg p-2 text-slate-400"><X size={18}/></button></div><form onSubmit={saveProperty} className="mt-5 grid gap-3 sm:grid-cols-2">{propertyError && <p className="sm:col-span-2 text-sm text-rose-700">{propertyError}</p>}<input required value={propertyForm.name} onChange={e=>setPropertyForm(p=>({...p,name:e.target.value}))} placeholder="Property name" className="rounded-xl border p-3 text-sm"/><input required value={propertyForm.location} onChange={e=>setPropertyForm(p=>({...p,location:e.target.value}))} placeholder="Location" className="rounded-xl border p-3 text-sm"/><input required type="number" min="0" value={propertyForm.price} onChange={e=>setPropertyForm(p=>({...p,price:e.target.value}))} placeholder="Price (GH₵)" className="rounded-xl border p-3 text-sm"/><select value={propertyForm.status} onChange={e=>setPropertyForm(p=>({...p,status:e.target.value}))} className="rounded-xl border p-3 text-sm"><option>Available</option><option>Reserved</option><option>Sold</option><option>Rented</option><option>Unavailable</option></select><input type="number" min="0" value={propertyForm.beds} onChange={e=>setPropertyForm(p=>({...p,beds:e.target.value}))} placeholder="Bedrooms" className="rounded-xl border p-3 text-sm"/><input type="number" min="0" value={propertyForm.baths} onChange={e=>setPropertyForm(p=>({...p,baths:e.target.value}))} placeholder="Bathrooms" className="rounded-xl border p-3 text-sm"/><input type="number" min="0" value={propertyForm.area} onChange={e=>setPropertyForm(p=>({...p,area:e.target.value}))} placeholder="Area (m²)" className="rounded-xl border p-3 text-sm"/><select value={propertyForm.propertyType} onChange={e=>setPropertyForm(p=>({...p,propertyType:e.target.value}))} className="rounded-xl border p-3 text-sm"><option>Apartment</option><option>House</option><option>Villa</option><option>Land</option><option>Commercial</option></select><textarea value={propertyForm.description} onChange={e=>setPropertyForm(p=>({...p,description:e.target.value}))} placeholder="Description (optional)" className="sm:col-span-2 rounded-xl border p-3 text-sm"/><div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={()=>setPropertyModal(false)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button><button disabled={propertySaving} className="rounded-xl bg-slate-900 px-4 py-2 text-sm text-white">{propertySaving ? "Saving..." : editingProperty ? "Save changes" : "Create property"}</button></div></form></div></div>}
    {showLeadModal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold">Add a new lead</h2><p className="mt-1 text-xs text-slate-400">Capture a prospective customer enquiry.</p></div><button onClick={()=>setShowLeadModal(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18}/></button></div><form onSubmit={addLead} className="mt-5 space-y-3">{leadError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{leadError}</p>}{[["name","Full name"],["email","Email address"],["phone","Phone number"],["interest","Property interest"],["budget","Budget range"]].map(([k,label])=><input key={k} required={k==="name"} value={leadForm[k as keyof typeof leadForm]} onChange={e=>setLeadForm(prev=>({...prev,[k]:e.target.value}))} placeholder={label} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500"/>)}<div className="flex justify-end gap-2 pt-2"><button type="button" onClick={()=>setShowLeadModal(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm">Cancel</button><button type="submit" disabled={leadSaving} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60">{leadSaving ? "Saving…" : "Save lead"}</button></div></form></div></div>}
  </div>;
}
