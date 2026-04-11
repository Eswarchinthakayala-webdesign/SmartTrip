import React, { useState, useEffect } from "react";
import {
  AlertTriangle, Phone, ShieldAlert, Heart, MapPin,
  Smartphone, Plus, X, Loader2, Navigation, CheckCircle2,
  AlertCircle, Info, ChevronRight, Cloud, UserCircle2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";

/* ─── Types ──────────────────────────────────────────────────────── */
interface Contact {
  name: string;
  phone: string;
}

interface Alert {
  id: string;
  alert_type: string;
  severity: string;
  title: string;
  description: string;
  location: string;
  issued_at: string;
}

interface HospitalInfo {
  name: string;
  distance_km: number;
  address: string;
}

interface MedicalInfo {
  blood_group: string;
  allergies: string;
  medications: string;
  insurance_policy: string;
}

/* ─── Shared input style ─────────────────────────────────────────── */
const inputCls =
  "w-full px-3.5 py-2.5 rounded-xl text-sm text-foreground bg-background border border-border " +
  "placeholder:text-muted-foreground/50 outline-none " +
  "focus:border-[rgba(217,119,87,0.5)] dark:focus:border-[rgba(232,144,110,0.4)] transition-colors leading-relaxed";

/* ─── Section card wrapper ───────────────────────────────────────── */
const Section: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children, className = "",
}) => (
  <div className={`rounded-2xl border border-border bg-card overflow-hidden ${className}`}>
    {children}
  </div>
);

const SectionHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ icon, title, subtitle, action }) => (
  <div className="flex items-center justify-between px-5 py-4 border-b border-border">
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-[rgba(217,119,87,0.1)] dark:bg-[rgba(232,144,110,0.1)] border border-[rgba(217,119,87,0.2)] dark:border-[rgba(232,144,110,0.18)]">
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-foreground leading-tight">{title}</h3>
        {subtitle && <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">{subtitle}</p>}
      </div>
    </div>
    {action}
  </div>
);

/* ─── Modal wrapper ──────────────────────────────────────────────── */
const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, icon, children }) => (
  <AnimatePresence>
    {open && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="w-full max-w-md rounded-2xl border border-border bg-card overflow-hidden shadow-2xl"
        >
          {/* Modal header */}
          <div className="flex items-start justify-between px-5 pt-5 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-[rgba(217,119,87,0.1)] border border-[rgba(217,119,87,0.2)]">
                {icon}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                {subtitle && <p className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</p>}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 py-5">{children}</div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

/* ─── Alert severity badge ───────────────────────────────────────── */
const SeverityBadge: React.FC<{ severity: string }> = ({ severity }) => {
  const high = severity === "high";
  return (
    <span
      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide ${
        high
          ? "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
          : "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
      }`}
    >
      {severity}
    </span>
  );
};

/* ─── Main component ─────────────────────────────────────────────── */
export const SafetyManager = ({
  tripId,
  token,
}: {
  tripId: string | number | null;
  token: string;
}) => {
  const [loading, setLoading] = useState(false);
  const [sosLoading, setSosLoading] = useState(false);
  const [sosSuccess, setSosSuccess] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [hospital, setHospital] = useState<HospitalInfo | null>(null);
  const [emergencyNums, setEmergencyNums] = useState<Record<string, string> | null>(null);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showMedicalModal, setShowMedicalModal] = useState(false);
  const [newContact, setNewContact] = useState({ name: "", phone: "" });
  const [savingContact, setSavingContact] = useState(false);
  const [savingMedical, setSavingMedical] = useState(false);
  const [medicalInfo, setMedicalInfo] = useState<MedicalInfo>({
    blood_group: "",
    allergies: "",
    medications: "",
    insurance_policy: "",
  });

  const headers = { Authorization: `Bearer ${token}` };
  const jsonHeaders = { ...headers, "Content-Type": "application/json" };

  useEffect(() => {
    if (!token) return;
    fetchContacts();
    fetchMedicalInfo();
    if (tripId) fetchAlerts();
  }, [token, tripId]);

  const fetchContacts = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/safety/contacts`, { headers });
      if (res.ok) setContacts((await res.json()).contacts ?? []);
    } catch (e) { console.error("[safety] contacts:", e); }
  };

  const fetchMedicalInfo = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/safety/medical`, { headers });
      if (res.ok) setMedicalInfo(await res.json());
    } catch (e) { console.error("[safety] medical:", e); }
  };

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/safety/alerts/${tripId}`, { headers });
      if (res.ok) setAlerts(await res.json());
    } catch (e) { console.error("[safety] alerts:", e); }
    finally { setLoading(false); }
  };

  const handleSOS = () => {
    setSosLoading(true);
    setSosSuccess(false);
    navigator.geolocation.getCurrentPosition(
      async ({ coords: { latitude, longitude } }) => {
        try {
          const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/safety/sos`, {
            method: "POST",
            headers: jsonHeaders,
            body: JSON.stringify({ lat: latitude, lng: longitude, trip_id: tripId }),
          });
          if (res.ok) {
            const data = await res.json();
            setHospital(data.hospital);
            setEmergencyNums(data.emergency_numbers);
            setSosSuccess(true);
          }
        } catch (e) { console.error("[safety] sos:", e); }
        finally { setSosLoading(false); }
      },
      () => {
        setSosLoading(false);
        alert("Please enable location access to trigger SOS.");
      }
    );
  };

  const addContact = async () => {
    if (!newContact.name.trim() || !newContact.phone.trim()) return;
    setSavingContact(true);
    const updated = [...contacts, newContact];
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/safety/contacts`, {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify({ contacts: updated }),
      });
      if (res.ok) {
        setContacts(updated);
        setNewContact({ name: "", phone: "" });
        setShowContactModal(false);
      }
    } catch (e) { console.error("[safety] add-contact:", e); }
    finally { setSavingContact(false); }
  };

  const removeContact = async (idx: number) => {
    const updated = contacts.filter((_, i) => i !== idx);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/safety/contacts`, {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify({ contacts: updated }),
      });
      if (res.ok) setContacts(updated);
    } catch (e) { console.error("[safety] remove-contact:", e); }
  };

  const saveMedical = async () => {
    setSavingMedical(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/safety/medical`, {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify(medicalInfo),
      });
      if (res.ok) setShowMedicalModal(false);
    } catch (e) { console.error("[safety] save-medical:", e); }
    finally { setSavingMedical(false); }
  };

  const hasMedical = !!(medicalInfo.blood_group || medicalInfo.allergies || medicalInfo.medications);

  return (
    <div className="space-y-5 w-full max-w-full pb-10">

      {/* ── SOS Banner ─────────────────────────────────────────── */}
      <div className="rounded-2xl overflow-hidden border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30">
        <div className="flex flex-col md:flex-row items-center gap-6 px-6 py-7">

          {/* Copy */}
          <div className="flex-1 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2 mb-3">
              <ShieldAlert className="w-4 h-4 text-red-500 dark:text-red-400" />
              <span className="text-[11px] font-semibold text-red-500 dark:text-red-400 uppercase tracking-widest">
                Emergency SOS
              </span>
            </div>
            <h2
              className="text-2xl md:text-3xl font-bold text-red-700 dark:text-red-300 mb-2 tracking-tight"
              style={{ fontFamily: "'Lora', Georgia, serif" }}
            >
              Need immediate help?
            </h2>
            <p className="text-sm text-red-600/80 dark:text-red-400/80 leading-relaxed max-w-sm">
              Triggering SOS will share your live location with all emergency contacts and show the nearest hospital.
            </p>
          </div>

          {/* Button */}
          <div className="flex flex-col items-center gap-3 shrink-0">
            <button
              onClick={handleSOS}
              disabled={sosLoading}
              className="relative w-28 h-28 rounded-full flex flex-col items-center justify-center bg-white dark:bg-red-950 border-2 border-red-300 dark:border-red-700 shadow-lg shadow-red-500/20 hover:shadow-red-500/40 hover:border-red-400 active:scale-95 transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {sosLoading ? (
                <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
              ) : (
                <>
                  <span className="absolute inset-0 rounded-full border-2 border-red-300 dark:border-red-600 animate-ping opacity-20" />
                  <AlertTriangle className="w-9 h-9 text-red-500 dark:text-red-400 mb-0.5" />
                  <span className="text-base font-bold text-red-600 dark:text-red-300">SOS</span>
                </>
              )}
            </button>
            <span className="text-[11px] text-red-500/70 dark:text-red-400/60 font-medium">
              {contacts.length === 0 ? "Add contacts first" : `Notifies ${contacts.length} contact${contacts.length !== 1 ? "s" : ""}`}
            </span>
          </div>
        </div>

        {/* SOS result */}
        <AnimatePresence>
          {sosSuccess && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-red-200 dark:border-red-900/50 px-6 py-5 bg-white/60 dark:bg-red-950/50"
            >
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 className="w-4 h-4 text-green-500 darkink:text-green-400" />
                <p className="text-sm font-semibold text-foreground">
                  SOS sent to {contacts.length} contact{contacts.length !== 1 ? "s" : ""}
                </p>
              </div>

              {hospital && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1 font-medium">
                      Nearest hospital
                    </p>
                    <p className="text-sm font-semibold text-foreground">{hospital.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {hospital.address}
                    </p>
                    <p className="text-xs font-medium text-red-600 dark:text-red-400 mt-0.5">
                      {hospital.distance_km} km away
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-card text-sm font-medium text-foreground hover:bg-muted transition-colors">
                      <Navigation className="w-3.5 h-3.5" /> Directions
                    </button>
                    {emergencyNums?.ambulance && (
                      <a
                        href={`tel:${emergencyNums.ambulance}`}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" /> {emergencyNums.ambulance}
                      </a>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Bottom grid ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Left column — Contacts + Medical */}
        <div className="lg:col-span-1 space-y-5">

          {/* Emergency Contacts */}
          <Section>
            <SectionHeader
              icon={<UserCircle2 className="w-4 h-4 text-[#D97757] dark:text-[#E8906E]" />}
              title="Emergency contacts"
              subtitle="Notified via SMS during SOS"
              action={
                <button
                  onClick={() => setShowContactModal(true)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  title="Add contact"
                >
                  <Plus className="w-4 h-4" />
                </button>
              }
            />

            <div className="p-4">
              {contacts.length === 0 ? (
                <div className="py-8 flex flex-col items-center text-center rounded-xl border border-dashed border-border">
                  <Smartphone className="w-7 h-7 text-muted-foreground/30 mb-2" />
                  <p className="text-xs text-muted-foreground max-w-[180px] leading-relaxed">
                    Add contacts who should be alerted in an emergency.
                  </p>
                  <button
                    onClick={() => setShowContactModal(true)}
                    className="mt-3 text-xs font-medium text-[#D97757] dark:text-[#E8906E] hover:underline"
                  >
                    + Add first contact
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {contacts.map((c, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-muted/40 group hover:bg-muted/70 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[rgba(217,119,87,0.12)] dark:bg-[rgba(232,144,110,0.1)] border border-[rgba(217,119,87,0.2)] flex items-center justify-center text-[11px] font-semibold text-[#C4623E] dark:text-[#F0A882] shrink-0">
                          {c.name[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate leading-tight">{c.name}</p>
                          <p className="text-[11px] text-muted-foreground font-mono truncate">{c.phone}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => removeContact(i)}
                        className="w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 opacity-0 group-hover:opacity-100 transition-all shrink-0"
                        title="Remove"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Section>

          {/* Medical info */}
          <Section>
            <SectionHeader
              icon={<Heart className="w-4 h-4 text-red-500" />}
              title="Health profile"
              subtitle="Shared with emergency responders"
            />
            <div className="p-4">
              {hasMedical ? (
                <div className="space-y-2.5">
                  {medicalInfo.blood_group && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground text-xs">Blood type</span>
                      <span className="font-semibold text-foreground">{medicalInfo.blood_group}</span>
                    </div>
                  )}
                  {medicalInfo.allergies && (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-muted-foreground text-xs">Allergies</span>
                      <span className="text-sm text-foreground leading-relaxed">{medicalInfo.allergies}</span>
                    </div>
                  )}
                  {medicalInfo.medications && (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-muted-foreground text-xs">Medications</span>
                      <span className="text-sm text-foreground leading-relaxed">{medicalInfo.medications}</span>
                    </div>
                  )}
                  {medicalInfo.insurance_policy && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground text-xs">Insurance #</span>
                      <span className="font-mono text-xs text-foreground">{medicalInfo.insurance_policy}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-5 flex flex-col items-center text-center rounded-xl border border-dashed border-border">
                  <Heart className="w-7 h-7 text-muted-foreground/25 mb-2" />
                  <p className="text-xs text-muted-foreground max-w-[180px] leading-relaxed">
                    No health profile yet. Add info for emergency responders.
                  </p>
                </div>
              )}

              <button
                onClick={() => setShowMedicalModal(true)}
                className="w-full mt-4 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium text-[#D97757] dark:text-[#E8906E] hover:bg-[rgba(217,119,87,0.06)] dark:hover:bg-[rgba(232,144,110,0.08)] border border-[rgba(217,119,87,0.2)] dark:border-[rgba(232,144,110,0.18)] transition-colors"
              >
                {hasMedical ? "Update health profile" : "Add health profile"}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </Section>
        </div>

        {/* Right column — Safety alerts */}
        <div className="lg:col-span-2">
          <Section className="h-full flex flex-col">
            <SectionHeader
              icon={<AlertCircle className="w-4 h-4 text-amber-500" />}
              title="Active advisories"
              subtitle="Real-time alerts for your destination"
            />

            <ScrollArea className="flex-1">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 opacity-50">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">Scanning local intel…</p>
                </div>
              ) : alerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center px-6">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                  </div>
                  <h4 className="text-sm font-semibold text-foreground mb-1">No active alerts</h4>
                  <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                    {tripId
                      ? "Everything looks safe for your destination. We'll notify you if conditions change."
                      : "Select a trip to see real-time safety advisories."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {alerts.map((alert) => {
                    const isHigh = alert.severity === "high";
                    return (
                      <motion.div
                        key={alert.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="px-5 py-4 hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex gap-3">
                          {/* Icon */}
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              isHigh
                                ? "bg-red-100 dark:bg-red-900/30"
                                : "bg-amber-100 dark:bg-amber-900/30"
                            }`}
                          >
                            {alert.alert_type === "weather" ? (
                              <Cloud className={`w-4 h-4 ${isHigh ? "text-red-500" : "text-amber-600 dark:text-amber-400"}`} />
                            ) : (
                              <ShieldAlert className={`w-4 h-4 ${isHigh ? "text-red-500" : "text-amber-600 dark:text-amber-400"}`} />
                            )}
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <h4 className="text-sm font-semibold text-foreground leading-tight">{alert.title}</h4>
                              <SeverityBadge severity={alert.severity} />
                              <span className="text-[10px] text-muted-foreground ml-auto shrink-0">
                                {new Date(alert.issued_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed mb-2">{alert.description}</p>
                            <div className="flex items-center gap-4">
                              <span className="flex items-center gap-1 text-[10px] text-muted-foreground/70">
                                <MapPin className="w-3 h-3" /> {alert.location}
                              </span>
                              <span className="flex items-center gap-1 text-[10px] text-muted-foreground/70">
                                <Info className="w-3 h-3" /> {alert.alert_type}
                              </span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </Section>
        </div>
      </div>

      {/* ── Add Contact Modal ──────────────────────────────────── */}
      <Modal
        open={showContactModal}
        onClose={() => { setShowContactModal(false); setNewContact({ name: "", phone: "" }); }}
        title="Add emergency contact"
        subtitle="They'll receive an SMS with your location during SOS."
        icon={<UserCircle2 className="w-4 h-4 text-[#D97757] dark:text-[#E8906E]" />}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Full name</label>
            <input
              type="text"
              placeholder="e.g. Rahul Sharma"
              value={newContact.name}
              onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
              className={inputCls}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Phone number</label>
            <input
              type="tel"
              placeholder="e.g. +91 98765 43210"
              value={newContact.phone}
              onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
              className={inputCls}
              onKeyDown={(e) => { if (e.key === "Enter") addContact(); }}
            />
          </div>
          <div className="flex gap-2.5 pt-2">
            <button
              onClick={() => { setShowContactModal(false); setNewContact({ name: "", phone: "" }); }}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium text-muted-foreground border border-border hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={addContact}
              disabled={!newContact.name.trim() || !newContact.phone.trim() || savingContact}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#D97757] dark:bg-[#C4623E] hover:bg-[#C4623E] dark:hover:bg-[#B5532F] disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              {savingContact ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Save contact
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Medical Info Modal ─────────────────────────────────── */}
      <Modal
        open={showMedicalModal}
        onClose={() => setShowMedicalModal(false)}
        title="Health profile"
        subtitle="Shared with first responders during an emergency."
        icon={<Heart className="w-4 h-4 text-red-500" />}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Blood type</label>
              <input
                type="text"
                placeholder="e.g. O+ Positive"
                value={medicalInfo.blood_group}
                onChange={(e) => setMedicalInfo({ ...medicalInfo, blood_group: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Insurance #</label>
              <input
                type="text"
                placeholder="Policy reference"
                value={medicalInfo.insurance_policy}
                onChange={(e) => setMedicalInfo({ ...medicalInfo, insurance_policy: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Allergies</label>
            <textarea
              rows={2}
              placeholder="Food, medicine, or environmental allergies…"
              value={medicalInfo.allergies}
              onChange={(e) => setMedicalInfo({ ...medicalInfo, allergies: e.target.value })}
              className={`${inputCls} resize-none`}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Active medications</label>
            <textarea
              rows={2}
              placeholder="List any prescriptions you are currently taking…"
              value={medicalInfo.medications}
              onChange={(e) => setMedicalInfo({ ...medicalInfo, medications: e.target.value })}
              className={`${inputCls} resize-none`}
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              onClick={() => setShowMedicalModal(false)}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium text-muted-foreground border border-border hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={saveMedical}
              disabled={savingMedical}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              {savingMedical ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Save health profile
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default SafetyManager;