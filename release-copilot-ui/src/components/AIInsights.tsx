import {
  Box,
  CardContent,
  Chip,
  Divider,
  Grid,
  Typography
} from "@mui/material";

import TipsAndUpdatesIcon from "@mui/icons-material/TipsAndUpdates";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";

type AIInsightsProps = {
  data: {
    health: string;
    summary: string;
    risks: string[];
    recommendations: string[];
    managerActions: string[];
  };
};

export default function AIInsights({ data }: AIInsightsProps) {
  const healthColor =
    data.health === "Red"
      ? "error"
      : data.health === "Amber"
      ? "warning"
      : "success";

  return (
    <>
      <CardContent>
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems="center"
          mb={3}
        >
          <Chip
            label={data.health}
            color={healthColor}
            sx={{
              fontWeight: 700,
              fontSize: 16,
              px: 1,
            }}
          />
        </Box>

        <Typography
          variant="caption"
          sx={{
            mb: 4,
            fontSize: 12,
            lineHeight: 1.8,
            color: "#444",
            textAlign: "start",
          }}
        >
          {data.summary}
        </Typography>

        <Divider sx={{ mb: 3 }} />
        
        <Grid spacing={3}>
          <Grid item xs={12} md={6}>
            <Typography
              variant="h6"
              fontWeight={700}
              gutterBottom
              color="error"
            >
              <WarningAmberIcon
                sx={{ mr: 1, verticalAlign: "middle" }}
              />
              Key Risks
            </Typography>

            {data.risks.map((risk, index) => (
              <Box
                key={index}
                sx={{
                  p: 1,
                  mb: 2,
                  borderRadius: 3,
                  background: "#fff4f4",
                  border: "1px solid #ffd6d6",
                }}
              >
                <Typography variant="caption" color="error">{risk}</Typography>
              </Box>
            ))}
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography
              variant="h6"
              fontWeight={700}
              gutterBottom
              color="info"
            >
              <TipsAndUpdatesIcon
                sx={{ mr: 1, verticalAlign: "middle" }}
              />
              Recommendations
            </Typography>

            {data.recommendations.map((rec, index) => (
              <Box
                key={index}
                sx={{
                  p: 1,
                  mb: 2,
                  borderRadius: 3,
                  background: "#f4fff7",
                  border: "1px solid #d6ffe2",
                }}
              >
                <Typography variant="caption" color="info">{rec}</Typography>
              </Box>
            ))}
          </Grid>

           <Grid item xs={12} md={6}>
            <Typography
              variant="h6"
              fontWeight={700}
              gutterBottom
              color="warning"
            >
              <TipsAndUpdatesIcon
                sx={{ mr: 1, verticalAlign: "middle" }}
              />
              My Action
            </Typography>

            {data.managerActions.map((action, index) => (
              <Box
                key={index}
                sx={{
                  p: 1,
                  mb: 2,
                  borderRadius: 3,
                  background: "#fff",
                  border: "1px solid #e3dee8ff",
                }}
              >
                <Typography variant="caption" color="warning">{action}</Typography>
              </Box>
            ))}
          </Grid>
        </Grid>

        
      </CardContent>
    </>
  );
}