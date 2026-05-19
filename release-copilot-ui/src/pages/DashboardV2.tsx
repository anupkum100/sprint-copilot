import {
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Grid,
    LinearProgress,
    Typography,
} from "@mui/material";

const data = {
    status: "Not Ready",
    score: 42,
    storyPoints: { total: 80, completed: 35, pending: 45 },
    blockers: [
        { id: "FRAML-27879", owner: "Ashutosh Pathak", days: 7 },
    ],
    team: [
        { name: "Minakshi Desale", tasks: 2 },
        { name: "Sireen Gothadiya", tasks: 5 },
        { name: "Avinash Kumar", tasks: 2 },
        { name: "Ashutosh Pathak", tasks: 1 },
    ],
};

export default function DashboardV2() {
    const getColor = () => {
        if (data.status === "Ready") return "success";
        if (data.status === "Risk") return "warning";
        return "error";
    };

    return (
        <Box p={3}>
            {/* Header */}
            <Box display="flex" justifyContent="space-between" mb={3}>
                <Typography variant="h5">Release Dashboard</Typography>
                <Button variant="outlined">Refresh</Button>
            </Box>

            {/* Status */}
            <Card sx={{ mb: 3 }}>
                <CardContent>
                    <Typography variant="h6">Release Status</Typography>

                    <Box display="flex" alignItems="center" gap={2} mt={1}>
                        <Chip label={data.status} color={getColor()} />
                        <Typography color="text.secondary">
                            {data.score}% Complete
                        </Typography>
                    </Box>

                    <LinearProgress
                        variant="determinate"
                        value={data.score}
                        sx={{ mt: 2 }}
                    />
                </CardContent>
            </Card>

            {/* Story Points */}
            <Grid container spacing={2} mb={3}>
                {["total", "completed", "pending"].map((key) => (
                    <Grid item xs={4} key={key}>
                        <Card>
                            <CardContent>
                                <Typography color="text.secondary">
                                    {key.toUpperCase()}
                                </Typography>
                                <Typography variant="h6">
                                    {data.storyPoints[key]}
                                </Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                ))}
            </Grid>

            {/* Blockers */}
            <Card sx={{ mb: 3 }}>
                <CardContent>
                    <Typography variant="h6" gutterBottom>
                        ⚠️ Blockers
                    </Typography>

                    <Grid container spacing={2}>
                        {data.blockers.map((b) => (
                            <Grid item xs={6} key={b.id}>
                                <Card sx={{ background: "#fff3f3" }}>
                                    <CardContent>
                                        <Typography fontWeight="bold">{b.id}</Typography>
                                        <Typography variant="body2">{b.owner}</Typography>
                                        <Typography color="error">
                                            stuck for {b.days} days
                                        </Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                </CardContent>
            </Card>

            {/* Team Load */}
            <Card>
                <CardContent>
                    <Typography variant="h6" gutterBottom>
                        Team Load
                    </Typography>

                    <Grid container spacing={2}>
                        {data.team.map((m) => (
                            <Grid item xs={3} key={m.name}>
                                <Card variant="outlined">
                                    <CardContent>
                                        <Typography fontWeight="bold">
                                            {m.name}
                                        </Typography>
                                        <Typography color="text.secondary">
                                            {m.tasks} tasks
                                        </Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                </CardContent>
            </Card>
        </Box>
    );
}