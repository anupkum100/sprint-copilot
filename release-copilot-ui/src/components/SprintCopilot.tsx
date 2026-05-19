import {
    Box,
    Button,
    Chip,
    CircularProgress,
    Paper,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import SendIcon from "@mui/icons-material/Send";
import PersonIcon from "@mui/icons-material/Person";
import { useState } from "react";
import ReactMarkdown from "react-markdown";

const suggestions = [
    "What are the biggest sprint risks?",
    "Who is overloaded in this sprint?",
    "Will this sprint spill over?",
    "Which blockers need escalation?",
    "Give me standup talking points",
    "Summarize sprint execution health",
];

export default function SprintCopilot({ team }) {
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
                height: "calc(100vh - 200px)",
                display: "flex",
                flexDirection: "column",
                borderRadius: 6,
                overflow: "hidden",
                background: "#0d1117",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.08)",
            }}
        >
            {/* Header */}
            <Box
                sx={{
                    p: 2,
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                    background: "linear-gradient(180deg, #111827 0%, #0d1117 100%)",
                }}
            >
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Sprint Copilot
                </Typography>
                <Typography variant="body2" color="#9ca3af">
                    AI-powered sprint execution assistant
                </Typography>
            </Box>

            {/* Suggestions */}
            {/* {messages.length === 0 && ( */}
            <Box sx={{ p: 2, display: "flex", flexWrap: "wrap", gap: 1 }}>
                {suggestions.map((item) => (
                    <Chip
                        key={item}
                        label={item}
                        onClick={() => askCopilot(item)}
                        sx={{
                            fontSize: 12,
                            background: "#161b22",
                            color: "#d1d5db",
                            border: "1px solid transparent",
                            backgroundImage: "linear-gradient(#161b22, #161b22), linear-gradient(135deg, #7c3aed 0%, #2563eb 100%)",
                            backgroundOrigin: "border-box",
                            backgroundClip: "padding-box, border-box",
                            "&:hover": { background: "#1f2937" },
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
                                    <SmartToyIcon sx={{ mt: 0.5, color: "#8b5cf6" }} />
                                )}
                                <Paper
                                    sx={{
                                        px: 1,
                                        py: 0.5,
                                        borderRadius: 2,
                                        fontSize: 12,
                                        background:
                                            message.role === "user" ? "linear-gradient(135deg, #7c3aed 0%, #2563eb 100%)" : "#161b22",
                                        color: "#fff",
                                        border:
                                            message.role === "assistant"
                                                ? "1px solid rgba(255,255,255,0.08)"
                                                : "none",
                                    }}
                                >
                                    {message.role === "assistant" ? (
                                        <Box
                                            sx={{
                                                fontSize: 12,
                                                textAlign: "left",
                                                "& p": { mb: 1 },
                                                "& ul": { pl: 2 },
                                                "& li": { mb: 0 },
                                                "& strong": { color: "#9b97dcff" },
                                                "& h1,& h2,& h3": { my: 1 },
                                            }}
                                        >
                                            <ReactMarkdown>{message.content}</ReactMarkdown>
                                        </Box>
                                    ) : (
                                        <Typography sx={{ fontSize: 14 }}>{message.content}</Typography>
                                    )}
                                </Paper>
                                {message.role === "user" && (
                                    <PersonIcon sx={{ mt: 0.5, color: "#60a5fa" }} />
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
                                color: "#9ca3af",
                            }}
                        >
                            <CircularProgress size={18} />
                            <Typography variant="body2">
                                Sprint Copilot is analyzing...
                            </Typography>
                        </Box>
                    )}
                </Stack>
            </Box>

            {/* Input */}
            <Box
                sx={{
                    p: 2,
                    borderTop: "1px solid rgba(255,255,255,0.08)",
                    background: "#0f172a",
                }}
            >
                <Box sx={{ display: "flex", gap: 1 }}>
                    <TextField
                        fullWidth
                        multiline
                        maxRows={4}
                        placeholder="Ask Sprint Copilot anything..."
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
                                borderRadius: 4,
                                background: "#111827",
                                color: "#fff",
                                fontSize: 14,
                            },
                            "& textarea": { color: "#fff" },
                        }}
                    />
                    <Button
                        variant="contained"
                        onClick={() => askCopilot()}
                        disabled={loading}
                        sx={{
                            minWidth: 50,
                            borderRadius: 4,
                            background:
                                "linear-gradient(135deg, #7c3aed 0%, #2563eb 100%)",
                        }}
                    >
                        <SendIcon />
                    </Button>
                </Box>
            </Box>
        </Paper>
    );
}
