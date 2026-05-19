import React, { useMemo, useState } from "react";

/* =========================================================
   TYPES
========================================================= */

type Column = {
  key: string;
  label: string;
  field: string;
  visible: boolean;
};

type ColumnGroup = {
  groupKey: string;
  groupLabel: string;
  columns: Column[];
};

type TableConfig = {
  columnGroups: ColumnGroup[];
};

type RowData = Record<string, any>;

/* =========================================================
   CONFIG
========================================================= */

const tableConfig: TableConfig = {
  columnGroups: [
    {
      groupKey: "default",
      groupLabel: "Default Columns",
      columns: [
        {
          key: "sessionId",
          label: "Session ID",
          field: "sessionId",
          visible: true
        },
        {
          key: "sessionDate",
          label: "Session Date",
          field: "sessionDate",
          visible: true
        },
        {
          key: "riskScore",
          label: "Risk Score",
          field: "riskScore",
          visible: true
        }
      ]
    },

    {
      groupKey: "onlineRetail",
      groupLabel: "Online Retail",
      columns: [
        {
          key: "channel",
          label: "Channel",
          field: "channel",
          visible: true
        },
        {
          key: "businessCode",
          label: "Business Code",
          field: "businessCode",
          visible: false
        },
        {
          key: "ipAddress",
          label: "IP Address",
          field: "ipAddress",
          visible: false
        }
      ]
    },

    {
      groupKey: "wire",
      groupLabel: "Wire",
      columns: [
        {
          key: "channel",
          label: "Channel",
          field: "channel",
          visible: false
        },
        {
          key: "businessCode",
          label: "Business Code",
          field: "businessCode",
          visible: true
        },
        {
          key: "traceNumber",
          label: "Trace Number",
          field: "traceNumber",
          visible: true
        }
      ]
    }
  ]
};

/* =========================================================
   SAMPLE DATA
========================================================= */

const sampleData: RowData[] = [
  {
    sessionId: "8923765091",
    sessionDate: "10/24/2022",
    riskScore: "9.4",
    channel: "Mobile",
    businessCode: "BUS001",
    ipAddress: "192.168.0.1",
    traceNumber: "34435465768798"
  },
  {
    sessionId: "8923765092",
    sessionDate: "10/25/2022",
    riskScore: "9.6",
    channel: "Web",
    businessCode: "BUS002",
    ipAddress: "10.10.10.1",
    traceNumber: "92837465019283"
  }
];

/* =========================================================
   COMPONENT
========================================================= */

const RiskAlertTable: React.FC = () => {
  const [showModal, setShowModal] = useState<boolean>(false);

  /**
   * visibility state:
   * {
   *   "onlineRetail.channel": true,
   *   "wire.channel": false
   * }
   */
  const initialVisibility = useMemo<Record<string, boolean>>(() => {
    const state: Record<string, boolean> = {};

    tableConfig.columnGroups.forEach((group) => {
      group.columns.forEach((column) => {
        const compositeKey = `${group.groupKey}.${column.key}`;

        state[compositeKey] = column.visible;
      });
    });

    return state;
  }, []);

  const [visibilityMap, setVisibilityMap] =
    useState<Record<string, boolean>>(initialVisibility);

  /* =========================================================
     DEDUPED TABLE COLUMNS
     - Same column key shown ONLY once
     - If ANY duplicate checkbox enabled => show column
  ========================================================= */

  const tableColumns = useMemo<Column[]>(() => {
    const dedupedMap = new Map<string, Column>();

    tableConfig.columnGroups.forEach((group) => {
      group.columns.forEach((column) => {
        const compositeKey = `${group.groupKey}.${column.key}`;

        const isVisible = visibilityMap[compositeKey];

        if (!isVisible) return;

        if (!dedupedMap.has(column.key)) {
          dedupedMap.set(column.key, column);
        }
      });
    });

    return Array.from(dedupedMap.values());
  }, [visibilityMap]);

  /* =========================================================
     TOGGLE CHECKBOX
  ========================================================= */

  const handleToggle = (
    groupKey: string,
    columnKey: string
  ) => {
    const compositeKey = `${groupKey}.${columnKey}`;

    setVisibilityMap((prev) => ({
      ...prev,
      [compositeKey]: !prev[compositeKey]
    }));
  };

  /* =========================================================
     UI
  ========================================================= */

  return (
    <div style={{ padding: 20 }}>
      {/* HEADER */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 20
        }}
      >
        <h2>Risk Alerts</h2>

        <button
          style={buttonStyle}
          onClick={() => setShowModal(true)}
        >
          Customize Columns
        </button>
      </div>

      {/* TABLE */}
      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            border: "1px solid #ddd"
          }}
        >
          <thead>
            <tr>
              {tableColumns.map((column) => (
                <th
                  key={column.key}
                  style={headerStyle}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {sampleData.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {tableColumns.map((column) => (
                  <td
                    key={column.key}
                    style={cellStyle}
                  >
                    {row[column.field]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* MODAL */}
      {showModal && (
        <div style={overlayStyle}>
          <div style={modalStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 20
              }}
            >
              <h3>Custom Columns</h3>

              <button
                onClick={() => setShowModal(false)}
                style={closeButtonStyle}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                maxHeight: 500,
                overflowY: "auto"
              }}
            >
              {tableConfig.columnGroups.map((group) => (
                <div
                  key={group.groupKey}
                  style={{ marginBottom: 30 }}
                >
                  <h4 style={groupTitleStyle}>
                    {group.groupLabel}
                  </h4>

                  <div style={gridStyle}>
                    {group.columns.map((column) => {
                      const compositeKey = `${group.groupKey}.${column.key}`;

                      return (
                        <label
                          key={compositeKey}
                          style={checkboxStyle}
                        >
                          <input
                            type="checkbox"
                            checked={
                              visibilityMap[compositeKey]
                            }
                            onChange={() =>
                              handleToggle(
                                group.groupKey,
                                column.key
                              )
                            }
                          />

                          {column.label}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: 20
              }}
            >
              <button
                style={buttonStyle}
                onClick={() => setShowModal(false)}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RiskAlertTable;

/* =========================================================
   STYLES
========================================================= */

const buttonStyle: React.CSSProperties = {
  padding: "10px 16px",
  border: "none",
  background: "#111827",
  color: "#fff",
  borderRadius: 6,
  cursor: "pointer"
};

const closeButtonStyle: React.CSSProperties = {
  border: "none",
  background: "transparent",
  fontSize: 18,
  cursor: "pointer"
};

const headerStyle: React.CSSProperties = {
  background: "#f3f4f6",
  padding: 12,
  borderBottom: "1px solid #ddd",
  textAlign: "left",
  fontWeight: 600
};

const cellStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #eee"
};

const overlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.4)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 1000
};

const modalStyle: React.CSSProperties = {
  width: 850,
  maxWidth: "95%",
  background: "#fff",
  borderRadius: 12,
  padding: 24,
  boxShadow: "0 10px 30px rgba(0,0,0,0.2)"
};

const groupTitleStyle: React.CSSProperties = {
  marginBottom: 12,
  color: "#0284c7"
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fill, minmax(220px, 1fr))",
  gap: 12
};

const checkboxStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  fontSize: 14
};