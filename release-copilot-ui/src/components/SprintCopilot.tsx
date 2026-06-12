import {
    Box,
    Button,
    Chip,
    CircularProgress,
    IconButton,
    Paper,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import SendIcon from "@mui/icons-material/Send";
import PersonIcon from "@mui/icons-material/Person";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import AIDataTable from "./AIDataTable";

const suggestions = [
    "What are the biggest sprint risks?",
    "Who is overloaded in this sprint?",
    "Will this sprint spill over?",
    "Which blockers need escalation?",
    "Give me standup talking points",
    "Summarize sprint execution health",
];

export default function SprintCopilot({ team }: { team: string }) {
    const [messages, setMessages] = useState<any[]>([]);
    const [prompt, setPrompt] = useState("");
    const [loading, setLoading] = useState(false);

    const askCopilot = async (userPrompt?: string) => {
        const finalPrompt = userPrompt || prompt;
        if (!finalPrompt.trim()) return;

        const updatedMessages = [
            ...messages,
            { role: "user", content: finalPrompt },
        ];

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
            setMessages([
                ...updatedMessages,
                { role: "assistant", content: data.response },
            ]);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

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
            </Box>

            {/* Suggestions */}
            {/* {messages.length === 0 && ( */}
            <Box sx={{ p: 1, display: "flex", flexWrap: "wrap", gap: 1 }}>
                {suggestions.map((item) => (
                    <Chip
                        key={item}
                        label={item}
                        onClick={() => askCopilot(item)}
                        sx={{
                            fontSize: 11,
                            fontFamily: "var(--hud)",
                            fontWeight: 600,
                            letterSpacing: 0.5,
                            borderRadius: 1.5,
                            background: "color-mix(in srgb, var(--primary) 6%, transparent)",
                            color: "var(--text)",
                            border: "1px solid color-mix(in srgb, var(--primary) 28%, transparent)",
                            transition: "all 0.15s",
                            "&:hover": {
                                background: "color-mix(in srgb, var(--primary) 14%, transparent)",
                                color: "var(--neon-cyan)",
                                boxShadow: "0 0 12px var(--panel-glow)",
                            },
                        }}
                    />
                ))}
            </Box>
            {/* )} */}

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
                                                            components={{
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
                            <Typography variant="caption" sx={{ fontFamily: "var(--mono)", letterSpacing: 1, animation: "blinker 1.2s linear infinite" }}>
                                &gt; ANALYZING...
                            </Typography>
                        </Box>
                    )}
                </Stack>
            </Box>

            {/* Input */}
            <Box
                sx={{
                    p: 1,
                    borderTop: "1px solid var(--panel-border)",
                    background: "color-mix(in srgb, var(--primary) 4%, transparent)",
                }}
            >
                <Box sx={{ display: "flex", gap: 1 }}>
                    <TextField
                        fullWidth
                        multiline
                        maxRows={4}
                        placeholder="Ask about your sprint..."
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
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
            </Box>
        </Paper>
    );
}
