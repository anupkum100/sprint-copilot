import {
    Box,
    Button,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    Tooltip,
    IconButton,
    Paper,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import HearingIcon from "@mui/icons-material/Hearing";
import HearingDisabledIcon from "@mui/icons-material/HearingDisabled";
import SendIcon from "@mui/icons-material/Send";
import PersonIcon from "@mui/icons-material/Person";
import AddCommentIcon from "@mui/icons-material/AddComment";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import AIDataTable from "./AIDataTable";

const SpeechRecognitionCtor: any =
    typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : undefined;

// ---- Engineer-name correction for voice input ------------------------------
// Speech recognition often mangles unusual names. We know the real names, so
// snap spoken words that sound / spell close to a name onto that name.

const levenshtein = (a: string, b: string) => {
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
            );
        }
    }
    return dp[a.length][b.length];
};

// Simplified Soundex: words that sound alike get the same code
const soundex = (w: string) => {
    const codes: Record<string, string> = {};
    "bfpv".split("").forEach((c) => (codes[c] = "1"));
    "cgjkqsxz".split("").forEach((c) => (codes[c] = "2"));
    "dt".split("").forEach((c) => (codes[c] = "3"));
    codes["l"] = "4";
    "mn".split("").forEach((c) => (codes[c] = "5"));
    codes["r"] = "6";
    const letters = w.toLowerCase().replace(/[^a-z]/g, "");
    if (!letters) return "";
    let out = letters[0].toUpperCase();
    let prev = codes[letters[0]] || "";
    for (let i = 1; i < letters.length && out.length < 4; i++) {
        const c = codes[letters[i]] || "";
        if (c && c !== prev) out += c;
        if (!"hw".includes(letters[i])) prev = c;
    }
    return out.padEnd(4, "0");
};

// Everyday words that look like names; never "correct" these on their own
const COMMON_WORDS = new Set(
    ("more table sable kale patel jain more shah rao kumar sutar wave save safe sale mail main " +
        "mark show list give tell status team ticket tickets story stories sprint risk risks " +
        "blocked blocker blockers done work load load who what when will where which about all " +
        "any each open close closed high low medium points point pending progress summary health " +
        "feature features epic epics standup notes data table week days day late spill over")
        .split(" ")
);

const sameName = (spoken: string, name: string) => {
    const a = spoken.toLowerCase();
    const b = name.toLowerCase();
    if (a === b) return true;
    const single = !/\s/.test(b);
    if (single) {
        // A lone first/last name is a weaker signal: be stricter
        if (a.length < 4 || b.length < 4 || COMMON_WORDS.has(a)) return false;
        const sim = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
        return sim >= 0.8 || (a[0] === b[0] && soundex(a) === soundex(b) && sim >= 0.6);
    }
    const similarity = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
    return similarity >= 0.75;
};

function correctEngineerNames(text: string, engineers: string[]) {
    if (!text || !engineers.length) return text;
    // Candidate spellings: full names first (longest match wins), then each part
    const keys = new Set<string>();
    engineers.forEach((full) => {
        const name = full.trim();
        if (!name || /^unassigned$/i.test(name)) return;
        keys.add(name);
        name.split(/\s+/).forEach((part) => part.length >= 3 && keys.add(part));
    });
    const sorted = [...keys].sort((x, y) => y.split(/\s+/).length - x.split(/\s+/).length);

    const tokens = text.split(/\s+/);
    const out: string[] = [];
    for (let i = 0; i < tokens.length; ) {
        let matched = false;
        for (const key of sorted) {
            const n = key.split(/\s+/).length;
            if (i + n > tokens.length) continue;
            const spoken = tokens.slice(i, i + n).join(" ").replace(/[^\p{L}\s'-]/gu, "");
            if (spoken && sameName(spoken, key)) {
                // Already spelled right: leave the user's token untouched
                out.push(spoken.toLowerCase() === key.toLowerCase() ? tokens.slice(i, i + n).join(" ") : key);
                i += n;
                matched = true;
                break;
            }
        }
        // Name split into two words by the recogniser, e.g. "Rushi kesh" -> "Rushikesh"
        if (!matched && i + 1 < tokens.length) {
            const joined = tokens[i] + tokens[i + 1];
            const key = sorted.find((k) => !/\s/.test(k) && k.length >= 6 && sameName(joined, k));
            if (key) {
                out.push(key);
                i += 2;
                matched = true;
            }
        }
        if (!matched) out.push(tokens[i++]);
    }
    return out.join(" ");
}

// Rotating status words shown while the copilot works, like a thinking agent
const THINKING_STEPS = [
    "Thinking",
    "Reading the sprint board",
    "Checking ticket statuses",
    "Crunching story points",
    "Looking at blockers",
    "Matching stories to epics",
    "Weighing delivery risk",
    "Connecting the dots",
    "Drafting the answer",
    "Almost there",
];
const THINKING_INTERVAL_MS = 2500;

function ThinkingText() {
    const [step, setStep] = useState(0);
    useEffect(() => {
        const id = setInterval(
            // Walk through the steps, then keep showing the last one
            () => setStep((i) => Math.min(i + 1, THINKING_STEPS.length - 1)),
            THINKING_INTERVAL_MS
        );
        return () => clearInterval(id);
    }, []);
    return (
        <Typography
            key={step}
            variant="caption"
            sx={{
                fontFamily: "var(--mono)",
                letterSpacing: 1,
                animation: "thinkingFade 0.5s ease-out, blinker 2.4s linear infinite 0.5s",
                "@keyframes thinkingFade": {
                    from: { opacity: 0, transform: "translateY(3px)" },
                    to: { opacity: 1, transform: "none" },
                },
            }}
        >
            &gt; {THINKING_STEPS[step]}…
        </Typography>
    );
}

// Hands-free wake phrase. Recognisers mishear brand-new words, so match fuzzily:
// a word that spells/sounds like "sprinta", ideally right after "OK / okay".
const WAKE_WORD = "sprinta";
const isWakePhrase = (text: string) => {
    const tokens = text
        .toLowerCase()
        .replace(/[^a-z\s]/g, " ")
        .split(/\s+/)
        .filter(Boolean);
    const sim = (w: string) =>
        1 - levenshtein(w, WAKE_WORD) / Math.max(w.length, WAKE_WORD.length);
    for (let i = 0; i < tokens.length; i++) {
        const candidates = [tokens[i], tokens[i] + (tokens[i + 1] || "")];
        const afterHey = i > 0 && /^(ok|okay|okey|kay|k|oakay)$/.test(tokens[i - 1]);
        for (const w of candidates) {
            if (w === "sprint" || w.length < 5) continue;
            const score = sim(w);
            const sounds = w[0] === "s" && soundex(w) === soundex(WAKE_WORD);
            if (score >= (afterHey ? 0.6 : 0.8) || (afterHey && sounds)) return true;
        }
    }
    return false;
};
const WAKE_STORAGE_KEY = "copilot.wakeWord";

// Short beep so you know it is listening without looking at the screen
const beep = () => {
    try {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new Ctx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
        osc.onended = () => ctx.close();
    } catch {
        /* audio cue is optional */
    }
};

// Pause after speaking before the question is sent automatically
const AUTO_SEND_DELAY_MS = 2500;

const suggestions = [
    "Show a table of tickets by status with counts and story points",
    "Show workload per assignee: open tickets, story points, in-progress count",
    "List all blocked or at-risk tickets with assignee, age and blocker reason",
    "Which tickets are likely to spill over? Show a table with reason and risk level",
    "List unassigned or unestimated tickets in this sprint",
    "Show tickets in progress for more than 3 days with no recent update",
    "Give standup notes per assignee: done, in progress, blocked",
    "Summarize sprint health: committed vs completed points, % done, days left",
];

export default function SprintCopilot({
    team,
    engineers = [],
}: {
    team: string;
    engineers?: string[];
}) {
    const engineersRef = useRef<string[]>(engineers);
    engineersRef.current = engineers;
    const [messages, setMessages] = useState<any[]>([]);
    const [prompt, setPrompt] = useState("");
    const [loading, setLoading] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);
    const [confirmNew, setConfirmNew] = useState(false);
    // Bumped on every new session so a reply still in flight from the old
    // session is discarded instead of leaking into the new one.
    const sessionRef = useRef(0);

    // Voice dictation: transcript goes into the input box so it can be edited
    const [listening, setListening] = useState(false);
    const [voiceError, setVoiceError] = useState("");
    const recognitionRef = useRef<any>(null);

    const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const transcriptRef = useRef("");
    const autoSendRef = useRef(false);
    // Always points at the latest askCopilot so timers don't use stale state
    const askRef = useRef<(p?: string) => void>(() => {});

    // Wake-word ("OK Sprinta") listener. Opt-in; it keeps the mic open while on.
    const [wakeEnabled, setWakeEnabled] = useState(
        () => localStorage.getItem(WAKE_STORAGE_KEY) === "1"
    );
    const wakeRecRef = useRef<any>(null);
    const [wakeHeard, setWakeHeard] = useState("");
    const startDictationRef = useRef<() => void>(() => {});

    const clearSilenceTimer = () => {
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
    };

    // Stop dictation. With send=false the text stays in the box for editing.
    const stopListening = (send = false) => {
        clearSilenceTimer();
        autoSendRef.current = send;
        recognitionRef.current?.stop();
    };

    const toggleListening = () => {
        if (listening) return stopListening(false);
        setVoiceError("");
        const rec = new SpeechRecognitionCtor();
        rec.lang = "en-US";
        rec.interimResults = true;
        rec.continuous = true; // we decide when the user has finished (silence timer)
        const base = prompt ? prompt.trimEnd() + " " : "";
        transcriptRef.current = "";
        autoSendRef.current = true;
        rec.onresult = (e: any) => {
            const text = Array.from(e.results)
                .map((r: any) => r[0].transcript)
                .join("");
            // Voice commands (spoken keywords):
            //  "scratch that" -> drop everything said before it and keep listening
            //  "hold on"      -> stop, don't send, leave the text to edit
            //  "send it"      -> send right now
            let cleaned = correctEngineerNames(text, engineersRef.current);
            const scratchAt = cleaned.toLowerCase().lastIndexOf("scratch that");
            if (scratchAt !== -1) {
                cleaned = cleaned.slice(scratchAt + "scratch that".length).trim();
            }
            const holdOn = /[\s,.]*\bhold on\b[\s,.!?]*$/i;
            const sendIt = /[\s,.]*\bsend it\b[\s,.!?]*$/i;
            const wantsHold = holdOn.test(cleaned);
            const wantsSend = !wantsHold && sendIt.test(cleaned);
            cleaned = cleaned.replace(holdOn, "").replace(sendIt, "").trim();

            transcriptRef.current = base + cleaned;
            setPrompt(transcriptRef.current);
            if (wantsHold) return stopListening(false);
            if (wantsSend) return stopListening(true);
            // Send after a short pause once the user stops speaking
            clearSilenceTimer();
            silenceTimerRef.current = setTimeout(
                () => stopListening(true),
                AUTO_SEND_DELAY_MS
            );
        };
        rec.onerror = (e: any) => {
            autoSendRef.current = false;
            if (e.error === "not-allowed" || e.error === "service-not-allowed") {
                setVoiceError("Microphone access is blocked. Allow it in the browser to use voice.");
            } else if (e.error !== "no-speech" && e.error !== "aborted") {
                setVoiceError(`Voice input failed (${e.error}).`);
            }
        };
        rec.onend = () => {
            clearSilenceTimer();
            setListening(false);
            recognitionRef.current = null;
            const text = transcriptRef.current.trim();
            if (autoSendRef.current && text) askRef.current(text);
            autoSendRef.current = false;
            transcriptRef.current = "";
        };
        recognitionRef.current = rec;
        setShowSuggestions(false);
        setListening(true);
        // Only one recogniser can own the mic: release the wake listener first
        if (wakeRecRef.current) {
            wakeRecRef.current.abort();
            wakeRecRef.current = null;
            setTimeout(() => recognitionRef.current === rec && rec.start(), 300);
        } else {
            rec.start();
        }
    };
    startDictationRef.current = toggleListening;

    useEffect(() => {
        localStorage.setItem(WAKE_STORAGE_KEY, wakeEnabled ? "1" : "0");
    }, [wakeEnabled]);

    // Listen for the wake phrase whenever we're idle; resumes after each dictation
    useEffect(() => {
        if (!SpeechRecognitionCtor || !wakeEnabled || listening || loading || confirmNew) return;
        let stopped = false;
        let timer: ReturnType<typeof setTimeout>;

        const start = () => {
            if (stopped) return;
            const rec = new SpeechRecognitionCtor();
            rec.lang = "en-US";
            rec.continuous = true;
            rec.interimResults = true;
            let triggered = false;
            rec.onresult = (e: any) => {
                // Only look at new results so an old match can't re-trigger
                const text = Array.from(e.results)
                    .slice(e.resultIndex)
                    .map((r: any) => r[0].transcript)
                    .join(" ");
                setWakeHeard(text.trim().slice(-60));
                if (!triggered && isWakePhrase(text)) {
                    triggered = true;
                    rec.abort();
                }
            };
            rec.onerror = (e: any) => {
                if (e.error !== "no-speech" && e.error !== "aborted") {
                    console.warn("[wake-word] recognition error:", e.error);
                    setWakeHeard(`(error: ${e.error})`);
                }
                if (e.error === "not-allowed" || e.error === "service-not-allowed") {
                    stopped = true;
                    setWakeEnabled(false);
                    setVoiceError("Microphone access is blocked. Allow it in the browser to use \"OK Sprinta\".");
                }
            };
            rec.onend = () => {
                wakeRecRef.current = null;
                if (stopped) return;
                if (triggered) {
                    beep();
                    startDictationRef.current();
                } else {
                    // Browsers end continuous recognition now and then: just restart
                    timer = setTimeout(start, 400);
                }
            };
            wakeRecRef.current = rec;
            try {
                rec.start();
            } catch {
                timer = setTimeout(start, 1000);
            }
        };
        start();

        return () => {
            stopped = true;
            clearTimeout(timer);
            wakeRecRef.current?.abort();
            wakeRecRef.current = null;
        };
    }, [wakeEnabled, listening, loading, confirmNew]);

    useEffect(
        () => () => {
            autoSendRef.current = false;
            clearSilenceTimer();
            recognitionRef.current?.abort();
        },
        []
    );

    const startNewSession = () => {
        autoSendRef.current = false;
        clearSilenceTimer();
        recognitionRef.current?.abort();
        sessionRef.current += 1;
        setMessages([]);
        setPrompt("");
        setLoading(false);
        setShowSuggestions(false);
        setConfirmNew(false);
    };

    // Keep the latest message / loading indicator in view
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, [messages, loading]);

    // Type-ahead: every word typed must appear in the suggestion
    const words = prompt.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filteredSuggestions = words.length
        ? suggestions.filter(
              (q) =>
                  q.toLowerCase() !== prompt.trim().toLowerCase() &&
                  words.every((w) => q.toLowerCase().includes(w))
          )
        : [];

    const askCopilot = async (userPrompt?: string) => {
        const finalPrompt = userPrompt || prompt;
        if (!finalPrompt.trim()) return;

        const updatedMessages = [
            ...messages,
            { role: "user", content: finalPrompt },
        ];

        autoSendRef.current = false;
        clearSilenceTimer();
        recognitionRef.current?.abort();
        const session = sessionRef.current;
        setMessages(updatedMessages);
        setPrompt("");

        try {
            setLoading(true);
            const response = await fetch(
                "http://localhost:5000/api/copilot/chat",
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        prompt: finalPrompt,
                        history: updatedMessages,
                        team: team,
                    }),
                }
            );
            const data = await response.json();
            if (session !== sessionRef.current) return;
            setMessages([
                ...updatedMessages,
                { role: "assistant", content: data.response },
            ]);
        } catch (err) {
            console.error(err);
        } finally {
            if (session === sessionRef.current) setLoading(false);
        }
    };

    askRef.current = askCopilot;

    return (
        <Paper
            sx={{
                height: { xs: "70vh", md: "100%" },
                minHeight: { xs: 320, md: 0 },
                display: "flex",
                flexDirection: "column",
                borderRadius: 3.5,
                overflow: "hidden",
                background: "var(--panel-bg)",
                color: "var(--text-h)",
                border: "1px solid var(--panel-border)",
                boxShadow:
                    "0 0 0 1px var(--panel-glow), 0 0 22px var(--panel-glow), inset 0 0 24px color-mix(in srgb, var(--panel-glow) 35%, transparent)",
                backdropFilter: "blur(6px)",
            }}
        >
            {/* Header */}
            <Box
                className="scanline-sweep"
                sx={{
                    position: "relative",
                    p: 1.5,
                    borderBottom: "1px solid var(--panel-border)",
                    background: "var(--copilot-header-bg)",
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                }}
            >
                <SmartToyIcon sx={{ color: "var(--neon-cyan)", fontSize: 26, filter: "drop-shadow(0 0 8px var(--panel-glow))" }} />
                <Box sx={{ textAlign: "left" }}>
                    <Typography sx={{ fontFamily: "var(--display)", fontWeight: 700, letterSpacing: 1.5, fontSize: 15, color: "var(--neon-cyan)", textShadow: "0 0 8px var(--panel-glow)" }}>
                        SPRINT COPILOT
                    </Typography>
                    <Typography sx={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", letterSpacing: 1 }}>
                        <span style={{ color: "var(--good)", animation: "blinker 1.4s linear infinite" }}>●</span> ONLINE · Sprint Assistant
                    </Typography>
                </Box>
                <Tooltip title="Start new session">
                    <span style={{ marginLeft: "auto" }}>
                        <IconButton
                            size="small"
                            onClick={() => setConfirmNew(true)}
                            sx={{ color: "var(--neon-cyan)", "&:hover": { filter: "drop-shadow(0 0 6px var(--panel-glow))" } }}
                        >
                            <AddCommentIcon sx={{ fontSize: 20 }} />
                        </IconButton>
                    </span>
                </Tooltip>
            </Box>

            <Dialog
                open={confirmNew}
                onClose={() => setConfirmNew(false)}
                maxWidth="xs"
                fullWidth
                slotProps={{
                    backdrop: { sx: { backdropFilter: "blur(3px)", background: "rgba(0,0,0,0.55)" } },
                    paper: {
                        sx: {
                            borderRadius: 3,
                            backgroundImage: "none",
                            background: "var(--panel-bg)",
                            color: "var(--text-h)",
                            border: "1px solid var(--panel-border)",
                            boxShadow: "0 0 0 1px var(--panel-glow), 0 12px 40px rgba(0,0,0,0.45)",
                        },
                    },
                }}
            >
                <DialogTitle
                    sx={{
                        fontFamily: "var(--display)",
                        fontWeight: 700,
                        fontSize: 15,
                        letterSpacing: 1,
                        color: "var(--neon-cyan)",
                        borderBottom: "1px solid var(--panel-border)",
                        background: "var(--copilot-header-bg)",
                    }}
                >
                    Start a new session?
                </DialogTitle>
                <DialogContent sx={{ pt: "16px !important" }}>
                    <DialogContentText sx={{ fontFamily: "var(--hud)", fontSize: 13, color: "var(--text)", lineHeight: 1.6 }}>
                        This clears the current conversation. Sessions are not saved, so it can't be
                        recovered, and the new session won't remember anything from this one.
                    </DialogContentText>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
                    <Button
                        onClick={() => setConfirmNew(false)}
                        sx={{
                            fontFamily: "var(--hud)",
                            textTransform: "none",
                            fontWeight: 600,
                            color: "var(--text)",
                            border: "1px solid var(--panel-border)",
                            borderRadius: 2,
                            "&:hover": { background: "color-mix(in srgb, var(--primary) 10%, transparent)" },
                        }}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={startNewSession}
                        variant="contained"
                        autoFocus
                        sx={{
                            fontFamily: "var(--hud)",
                            textTransform: "none",
                            fontWeight: 600,
                            borderRadius: 2,
                            background: "linear-gradient(135deg, var(--primary) 0%, var(--accent2) 100%)",
                            color: "var(--on-accent)",
                            boxShadow: "0 0 14px var(--panel-glow)",
                        }}
                    >
                        Start new session
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Chat Area */}
            <Box sx={{ flex: 1, overflowY: "auto", p: 2 }}>
                <Stack spacing={2}>
                    {messages.map((message, index) => (
                        <Box
                            key={index}
                            sx={{
                                display: "flex",
                                justifyContent:
                                    message.role === "user" ? "flex-end" : "flex-start",
                            }}
                        >
                            <Box
                                sx={{
                                    maxWidth: "85%",
                                    display: "flex",
                                    gap: 1,
                                    alignItems: "flex-start",
                                }}
                            >
                                {message.role === "assistant" && (
                                    <SmartToyIcon sx={{ mt: 0.5, color: "var(--neon-cyan)", filter: "drop-shadow(0 0 6px var(--panel-glow))" }} />
                                )}
                                <Paper
                                    sx={{
                                        textAlign: "left",
                                        px: 1.25,
                                        py: 0.75,
                                        borderRadius: 2,
                                        fontFamily: "var(--hud)",
                                        background:
                                            message.role === "user"
                                                ? "linear-gradient(135deg, color-mix(in srgb, var(--accent2) 25%, transparent) 0%, color-mix(in srgb, var(--primary) 18%, transparent) 100%)"
                                                : "var(--bubble-bg)",
                                        color: "var(--text-h)",
                                        border:
                                            message.role === "assistant"
                                                ? "1px solid var(--panel-border)"
                                                : "1px solid color-mix(in srgb, var(--accent2) 40%, transparent)",
                                        boxShadow:
                                            message.role === "user"
                                                ? "0 0 12px color-mix(in srgb, var(--accent2) 20%, transparent)"
                                                : "0 0 12px var(--panel-glow)",
                                    }}
                                >
                                    {message.role === "assistant" ? (
                                        <Box>
                                            <Box
                                                sx={{
                                                    fontSize: 12,
                                                    textAlign: "left",
                                                    "* ": { my: "0", fontSize: 11, lineHeight: 1.6 },
                                                    "& ul": { pl: 2 },
                                                    "& li": { pl: 1 },
                                                    "& ol": { pl: 0 },
                                                    "& ul li strong": { color: "var(--good)" },
                                                    "& h1, & h2, & h3": { color: "var(--neon-yellow)", mt: 2, fontFamily: "var(--display)" },
                                                    "& table": { borderCollapse: "collapse", width: "100%", minWidth: "max-content" },
                                                    "& th, & td": { border: "1px solid var(--panel-border)", padding: "4px 8px", textAlign: "left", verticalAlign: "top" },
                                                    "& th": { color: "var(--neon-cyan)", fontFamily: "var(--display)", background: "color-mix(in srgb, var(--primary) 10%, transparent)" },
                                                    "& a": { color: "var(--neon-cyan)", textDecoration: "underline" },
                                                }}
                                            >
                                                {message.type === "table" ? (
                                                    <AIDataTable
                                                        table={message.table}
                                                    />
                                                ) : (
                                                    <Box data-message-id={index}>
                                                        <ReactMarkdown
                                                            remarkPlugins={[remarkGfm]}
                                                            components={{
                                                                table: ({ children }) => (
                                                                    <Box sx={{ overflowX: "auto", my: 1 }}>
                                                                        <table>{children}</table>
                                                                    </Box>
                                                                ),
                                                                a: ({ href, children }) => (
                                                                    <a href={href} target="_blank" rel="noopener noreferrer">
                                                                        {children}
                                                                    </a>
                                                                ),
                                                            }}
                                                        >
                                                            {message.content}
                                                        </ReactMarkdown>
                                                    </Box>
                                                )}
                                            </Box>
                                            <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 0.5 }}>
                                                <IconButton
                                                    size="small"
                                                    onClick={() => {
                                                        const el = document.querySelector(`[data-message-id="${index}"]`);
                                                        if (el) {
                                                            const html = el.innerHTML;
                                                            const text = el.textContent || message.content;
                                                            navigator.clipboard.write([
                                                                new ClipboardItem({
                                                                    "text/html": new Blob([html], { type: "text/html" }),
                                                                    "text/plain": new Blob([text], { type: "text/plain" }),
                                                                }),
                                                            ]);
                                                        } else {
                                                            navigator.clipboard.writeText(message.content);
                                                        }
                                                    }}
                                                    sx={{
                                                        p: 0.5,
                                                        color: "var(--neon-cyan)",
                                                        "&:hover": { color: "var(--text-h)", filter: "drop-shadow(0 0 6px var(--panel-glow))" },
                                                    }}
                                                >
                                                    <ContentCopyIcon sx={{ fontSize: 16 }} />
                                                </IconButton>
                                            </Box>
                                        </Box>
                                    ) : (
                                        <Typography sx={{ fontSize: 12, fontFamily: "var(--hud)" }}>{message.content}</Typography>
                                    )}
                                </Paper>
                                {message.role === "user" && (
                                    <PersonIcon sx={{ mt: 0.5, color: "var(--neon-magenta)", filter: "drop-shadow(0 0 6px color-mix(in srgb, var(--magenta) 60%, transparent))" }} />
                                )}
                            </Box>
                        </Box>
                    ))}
                    {loading && (
                        <Box
                            sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 2,
                                color: "var(--neon-cyan)",
                            }}
                        >
                            <CircularProgress size={18} sx={{ color: "var(--neon-cyan)" }} />
                            <ThinkingText />
                        </Box>
                    )}
                    <div ref={bottomRef} />
                </Stack>
            </Box>

            {/* Input */}
            <Box
                sx={{
                    position: "relative",
                    p: 1,
                    borderTop: "1px solid var(--panel-border)",
                    background: "color-mix(in srgb, var(--primary) 4%, transparent)",
                }}
            >
                {showSuggestions && filteredSuggestions.length > 0 && (
                    <Paper
                        onMouseDown={(e) => e.preventDefault()}
                        sx={{
                            position: "absolute",
                            left: 8,
                            right: 8,
                            bottom: "100%",
                            mb: 0.5,
                            maxHeight: 220,
                            overflowY: "auto",
                            zIndex: 10,
                            background: "var(--panel-bg)",
                            border: "1px solid var(--panel-border)",
                            boxShadow: "0 0 14px var(--panel-glow)",
                        }}
                    >
                        {filteredSuggestions.map((item) => (
                            <Box
                                key={item}
                                onClick={() => {
                                    setShowSuggestions(false);
                                    askCopilot(item);
                                }}
                                sx={{
                                    px: 1.5,
                                    py: 0.75,
                                    cursor: "pointer",
                                    textAlign: "left",
                                    fontSize: 12,
                                    fontFamily: "var(--hud)",
                                    color: "var(--text)",
                                    "&:hover": {
                                        background: "color-mix(in srgb, var(--primary) 14%, transparent)",
                                        color: "var(--neon-cyan)",
                                    },
                                }}
                            >
                                {item}
                            </Box>
                        ))}
                    </Paper>
                )}
                <Box sx={{ display: "flex", gap: 1 }}>
                    <TextField
                        fullWidth
                        multiline
                        maxRows={4}
                        placeholder="Ask about your sprint..."
                        value={prompt}
                        onChange={(e) => {
                            if (listening) {
                                // User took over with the keyboard: stop dictation, don't auto-send
                                autoSendRef.current = false;
                                clearSilenceTimer();
                                recognitionRef.current?.abort();
                            }
                            setPrompt(e.target.value);
                            setShowSuggestions(e.target.value.trim().length > 0);
                        }}
                        onBlur={() => setShowSuggestions(false)}
                        onKeyDown={(e) => {
                            if (e.key === "Escape") setShowSuggestions(false);
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                setShowSuggestions(false);
                                askCopilot();
                            }
                        }}
                        sx={{
                            "& .MuiOutlinedInput-root": {
                                borderRadius: 2,
                                color: "var(--text-h)",
                                background: "var(--input-bg)",
                                fontFamily: "var(--mono)",
                                fontSize: 12,
                                padding: "8px 10px",
                                "& fieldset": { borderColor: "color-mix(in srgb, var(--primary) 30%, transparent)" },
                                "&:hover fieldset": { borderColor: "color-mix(in srgb, var(--primary) 50%, transparent)" },
                                "&.Mui-focused fieldset": { borderColor: "var(--neon-cyan)", boxShadow: "0 0 10px var(--panel-glow)" },
                            },
                            "& textarea": { color: "var(--text-h)" },
                            "& textarea::placeholder": { color: "var(--text-dim)", opacity: 1 },
                        }}
                    />
                    {SpeechRecognitionCtor && (
                        <Tooltip
                            title={
                                wakeEnabled
                                    ? 'Hands-free on: say "OK Sprinta" (click to turn off)'
                                    : 'Turn on hands-free: say "OK Sprinta" to start'
                            }
                        >
                            <Button
                                variant="outlined"
                                onClick={() => {
                                    setVoiceError("");
                                    setWakeEnabled((v) => !v);
                                }}
                                sx={{
                                    minWidth: 44,
                                    borderRadius: 2,
                                    color: wakeEnabled ? "var(--good)" : "var(--text-dim)",
                                    borderColor: wakeEnabled
                                        ? "var(--good)"
                                        : "color-mix(in srgb, var(--primary) 25%, transparent)",
                                }}
                            >
                                {wakeEnabled ? <HearingIcon sx={{ fontSize: 18 }} /> : <HearingDisabledIcon sx={{ fontSize: 18 }} />}
                            </Button>
                        </Tooltip>
                    )}
                    {SpeechRecognitionCtor && (
                        <Tooltip title={listening ? "Stop listening" : "Speak your question"}>
                            <Button
                                variant="outlined"
                                onClick={toggleListening}
                                disabled={loading}
                                sx={{
                                    minWidth: 44,
                                    borderRadius: 2,
                                    color: listening ? "var(--neon-red)" : "var(--neon-cyan)",
                                    borderColor: listening
                                        ? "var(--neon-red)"
                                        : "color-mix(in srgb, var(--primary) 40%, transparent)",
                                    animation: listening ? "blinker 1.2s linear infinite" : "none",
                                }}
                            >
                                {listening ? <MicOffIcon sx={{ fontSize: 18 }} /> : <MicIcon sx={{ fontSize: 18 }} />}
                            </Button>
                        </Tooltip>
                    )}
                    <Button
                        variant="contained"
                        onClick={() => askCopilot()}
                        disabled={loading}
                        sx={{
                            minWidth: 50,
                            borderRadius: 2,
                            background:
                                "linear-gradient(135deg, var(--primary) 0%, var(--accent2) 100%)",
                            color: "var(--on-accent)",
                            boxShadow: "0 0 14px var(--panel-glow)",
                            "&:hover": { boxShadow: "0 0 20px var(--panel-glow)" },
                        }}
                    >
                        <SendIcon sx={{ fontSize: 16 }} />
                    </Button>
                </Box>
                {(listening || voiceError || wakeEnabled) && (
                    <Typography
                        sx={{
                            mt: 0.5,
                            fontFamily: "var(--mono)",
                            fontSize: 11,
                            textAlign: "left",
                            color: voiceError ? "var(--neon-red)" : "var(--text-dim)",
                        }}
                    >
                        {voiceError || (!listening && wakeEnabled ? 'Hands-free on — say "OK Sprinta", wait for the beep, then ask.' + (wakeHeard ? `  Heard: "${wakeHeard}"` : "") : null) || `Listening… auto-sends ${AUTO_SEND_DELAY_MS / 1000}s after you stop. Say "scratch that" to redo, "hold on" to stop and edit, "send it" to send now.`}
                    </Typography>
                )}
            </Box>
        </Paper>
    );
}
