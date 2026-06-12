import {
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";

export default function AIDataTable({
    table,
}: any) {

    if (!table) return null;

    return (
        <TableContainer
            component={Paper}
            sx={{
                mt: 2,
                borderRadius: 3,
            }}
        >

            <Typography
                variant="subtitle2"
                sx={{
                    p: 2,
                    fontWeight: 700,
                }}
            >
                {table.title}
            </Typography>

            <Table size="small">

                <TableHead>

                    <TableRow>

                        {table.columns.map(
                            (
                                col: string,
                                idx: number,
                            ) => (
                                <TableCell
                                    key={idx}
                                    sx={{
                                        fontWeight: 700,
                                    }}
                                >
                                    {col}
                                </TableCell>
                            ),
                        )}

                    </TableRow>

                </TableHead>

                <TableBody>

                    {table.rows.map(
                        (
                            row: any[],
                            rowIndex: number,
                        ) => (

                            <TableRow
                                key={rowIndex}
                            >

                                {row.map(
                                    (
                                        cell,
                                        cellIndex,
                                    ) => (
                                        <TableCell
                                            key={
                                                cellIndex
                                            }
                                        >
                                            {cell}
                                        </TableCell>
                                    ),
                                )}

                            </TableRow>
                        ),
                    )}

                </TableBody>

            </Table>

        </TableContainer>
    );
}