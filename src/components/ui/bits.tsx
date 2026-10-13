import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import { Stack, Typography } from "./ui";
import Tooltip from "@mui/material/Tooltip";
import {
  alpha,
  useTheme,
  type SxProps,
  type Theme,
} from "@mui/material/styles";
import EventBusyIcon from "@mui/icons-material/EventBusy";
import EventIcon from "@mui/icons-material/Event";
import RepeatIcon from "@mui/icons-material/Repeat";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {
  PRIORITY_COLOR,
  PRIORITY_TEXT_COLOR,
  STATUS_COLOR,
  STATUS_TEXT_COLOR,
  mono,
  COMPONENT,
  PRIMITIVE,
  TYPOGRAPHY,
} from "@/theme";
import { dueLabel, isOverdue } from "@/utils/dates";
import { recurrenceText } from "@/domain/recurrence";
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Priority,
  type Project,
  type Recurrence,
  type TaskStatus,
} from "@/types";

export function MonoText({
  children,
  sx,
}: {
  children: ReactNode;
  sx?: object;
}) {
  return (
    <Box
      component="span"
      sx={{ fontFamily: mono, fontVariantNumeric: "tabular-nums", ...sx }}
    >
      {children}
    </Box>
  );
}

export function PriorityChip({
  priority,
  size = "small",
}: {
  priority: Priority;
  size?: "small" | "medium";
}) {
  const theme = useTheme();
  const dark = theme.palette.mode === "dark";
  const dotColor = PRIORITY_COLOR[priority];
  const textColor = PRIORITY_TEXT_COLOR[dark ? "dark" : "light"][priority];

  return (
    <Chip
      size={size}
      label={PRIORITY_LABEL[priority]}
      icon={
        <Box
          sx={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            bgcolor: dotColor,
            ml: "6px !important",
            flexShrink: 0,
          }}
        />
      }
      variant="outlined"
      sx={{
        color: textColor,
        borderColor: alpha(dotColor, dark ? 0.32 : 0.28),
        bgcolor: alpha(dotColor, dark ? 0.12 : 0.08),
        fontFamily: mono,
        fontSize: size === "small" ? "0.6875rem" : "0.75rem",
        fontWeight: 650,
        letterSpacing: "0.02em",
        transition: `all ${COMPONENT.transitionFast}`,
        "&:hover": {
          bgcolor: alpha(dotColor, dark ? 0.18 : 0.14),
          borderColor: alpha(dotColor, dark ? 0.45 : 0.38),
        },
      }}
    />
  );
}

export function PriorityDot({ priority }: { priority: Priority }) {
  return (
    <Tooltip title={"Prioridad " + PRIORITY_LABEL[priority].toLowerCase()}>
      <Box
        aria-label={"Prioridad " + PRIORITY_LABEL[priority]}
        sx={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          flexShrink: 0,
          bgcolor: PRIORITY_COLOR[priority],
        }}
      />
    </Tooltip>
  );
}

export function StatusChip({ status }: { status: TaskStatus }) {
  const theme = useTheme();
  const dark = theme.palette.mode === "dark";
  const dotColor = STATUS_COLOR[status];
  const textColor = STATUS_TEXT_COLOR[dark ? "dark" : "light"][status];

  return (
    <Chip
      size="small"
      label={STATUS_LABEL[status]}
      icon={
        <Box
          sx={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            bgcolor: dotColor,
            ml: "6px !important",
            flexShrink: 0,
          }}
        />
      }
      variant="outlined"
      sx={{
        color: textColor,
        bgcolor: alpha(dotColor, dark ? 0.12 : 0.08),
        border: "1px solid",
        borderColor: alpha(dotColor, dark ? 0.28 : 0.24),
        fontWeight: 650,
        fontSize: "0.75rem",
        letterSpacing: "0.01em",
        transition: `all ${COMPONENT.transitionFast}`,
        "&:hover": {
          bgcolor: alpha(dotColor, dark ? 0.18 : 0.14),
          borderColor: alpha(dotColor, dark ? 0.42 : 0.36),
        },
      }}
    />
  );
}

export function ProjectChip({
  project,
  onClick,
}: {
  project: Project | null;
  onClick?: () => void;
}) {
  if (!project) return null;
  return (
    <Chip
      size="small"
      label={project.name}
      onClick={onClick}
      icon={
        <Box
          sx={{
            width: 8,
            height: 8,
            borderRadius: "2px",
            bgcolor: project.color,
            ml: "8px !important",
          }}
        />
      }
      sx={{
        bgcolor: alpha(project.color, 0.1),
        color: "text.primary",
        cursor: onClick ? "pointer" : "default",
      }}
    />
  );
}

export function DueChip({
  dueAt,
  completedAt,
}: {
  dueAt: string;
  completedAt: string | null;
}) {
  const late = isOverdue(dueAt, completedAt);
  const theme = useTheme();
  const color = late ? theme.palette.error.main : theme.palette.text.secondary;
  return (
    <Chip
      size="small"
      variant="outlined"
      icon={
        late ? (
          <EventBusyIcon sx={{ fontSize: 14 }} />
        ) : (
          <EventIcon sx={{ fontSize: 14 }} />
        )
      }
      label={dueLabel(dueAt)}
      sx={{
        color,
        borderColor: alpha(color, 0.4),
        bgcolor: late ? alpha(theme.palette.error.main, 0.08) : "transparent",
        fontFamily: mono,
        fontVariantNumeric: "tabular-nums",
        fontFeatureSettings: '"tnum" 1',
        fontSize: "0.6875rem",
        borderRadius: `${COMPONENT.radiusChip}px`,
        "& .MuiChip-icon": { color },
      }}
    />
  );
}

export function RecurrenceChip({ recurrence }: { recurrence: Recurrence }) {
  return (
    <Chip
      size="small"
      variant="outlined"
      icon={<RepeatIcon sx={{ fontSize: 14 }} />}
      label={recurrenceText(recurrence)}
      sx={{ color: "text.secondary" }}
    />
  );
}

export function SectionTitle({
  children,
  action,
  icon,
}: {
  children: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="space-between"
      sx={{ mb: 1.5 }}
    >
      <Stack direction="row" alignItems="center" spacing={0.75}>
        {icon ? (
          <Box
            sx={{
              display: "flex",
              color: "text.secondary",
              "& svg": { fontSize: 18 },
            }}
          >
            {icon}
          </Box>
        ) : null}
        <Typography variant="overline" color="text.secondary">
          {children}
        </Typography>
      </Stack>
      {action}
    </Stack>
  );
}

interface KpiCardProps {
  label: string;
  value: ReactNode;
  unit?: string;
  delta?: number | null;
  hint?: string;
  accent?: string;
  icon?: ReactNode;
}

export function KpiCard({
  label,
  value,
  unit,
  delta,
  hint,
  accent,
  icon,
}: KpiCardProps) {
  const theme = useTheme();
  const tone = accent ?? theme.palette.primary.main;
  const trend =
    delta === null || delta === undefined || delta === 0
      ? {
          icon: <TrendingFlatIcon sx={{ fontSize: 16 }} />,
          color: theme.palette.text.secondary,
        }
      : delta > 0
        ? {
            icon: <TrendingUpIcon sx={{ fontSize: 16 }} />,
            color: theme.palette.success.main,
          }
        : {
            icon: <TrendingDownIcon sx={{ fontSize: 16 }} />,
            color: theme.palette.error.main,
          };

  return (
    <Paper
      sx={{
        p: 2,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: `${COMPONENT.radiusCard}px`,
        position: "relative",
        overflow: "hidden",
        height: "100%",
        bgcolor: (t) =>
          t.palette.mode === "dark"
            ? alpha(t.palette.background.paper, 0.88)
            : "background.paper",
        boxShadow: (t) =>
          t.palette.mode === "dark"
            ? COMPONENT.shadowDark.card
            : COMPONENT.shadowLight.card,
        transition: `transform ${COMPONENT.transitionNormal}, box-shadow ${COMPONENT.transitionNormal}, border-color ${COMPONENT.transitionNormal}`,
        "&:hover": {
          borderColor: alpha(tone, 0.5),
          boxShadow: (t) =>
            t.palette.mode === "dark"
              ? `0 12px 28px -4px rgba(0, 0, 0, 0.65), 0 0 0 1px ${alpha(tone, 0.35)}, 0 0 20px -4px ${alpha(tone, 0.25)}`
              : `0 12px 24px -4px rgba(15, 23, 42, 0.08), 0 4px 8px -2px rgba(15, 23, 42, 0.04), 0 0 0 1px ${alpha(tone, 0.28)}`,
          transform: "translateY(-2.5px)",
        },
        "&::after": {
          content: '""',
          position: "absolute",
          top: -24,
          right: -24,
          width: 96,
          height: 96,
          borderRadius: "50%",
          background: alpha(tone, 0.08),
          filter: "blur(24px)",
          pointerEvents: "none",
          opacity: 0,
          transition: "opacity 250ms ease",
        },
        "&:hover::after": {
          opacity: 1,
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 0.5 }}
      >
        <Typography
          variant="overline"
          color="text.secondary"
          sx={{ lineHeight: 1.2 }}
        >
          {label}
        </Typography>
        {icon ? (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 30,
              height: 30,
              borderRadius: `${COMPONENT.radiusButton}px`,
              bgcolor: alpha(tone, 0.1),
              border: "1px solid",
              borderColor: alpha(tone, 0.18),
              color: tone,
            }}
          >
            {icon}
          </Box>
        ) : null}
      </Stack>
      <Stack direction="row" alignItems="baseline" spacing={0.75}>
        <Typography
          sx={{
            fontFamily: mono,
            fontSize: TYPOGRAPHY.headline.fontSize,
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: "-0.025em",
            fontVariantNumeric: "tabular-nums",
            fontFeatureSettings: '"tnum" 1',
          }}
        >
          {value}
        </Typography>
        {unit ? (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontFamily: mono, fontSize: "0.8125rem", fontWeight: 500 }}
          >
            {unit}
          </Typography>
        ) : null}
      </Stack>
      <Stack
        direction="row"
        alignItems="center"
        spacing={0.5}
        sx={{ mt: 0.5, minHeight: 20 }}
      >
        {delta !== undefined && delta !== null ? (
          <Box
            sx={{ display: "flex", alignItems: "center", color: trend.color }}
          >
            {trend.icon}
            <MonoText sx={{ fontSize: "0.75rem", ml: 0.25, fontWeight: 600 }}>
              {delta > 0 ? "+" : ""}
              {delta}
            </MonoText>
          </Box>
        ) : null}
        {hint ? (
          <Typography variant="caption" color="text.secondary">
            {hint}
          </Typography>
        ) : null}
      </Stack>
    </Paper>
  );
}

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
  sx?: SxProps<Theme>;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  sx,
}: EmptyStateProps) {
  return (
    <Stack
      alignItems="center"
      justifyContent="center"
      spacing={compact ? 1.25 : 1.75}
      sx={[
        {
          py: compact ? 3 : 5,
          px: compact ? 2 : 3,
          textAlign: "center",
          color: "text.secondary",
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {icon ? (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: compact ? 44 : 60,
            height: compact ? 44 : 60,
            borderRadius: "50%",
            bgcolor: (t) =>
              alpha(
                t.palette.primary.main,
                t.palette.mode === "dark" ? 0.12 : 0.08,
              ),
            border: "1px solid",
            borderColor: (t) =>
              alpha(
                t.palette.primary.main,
                t.palette.mode === "dark" ? 0.28 : 0.2,
              ),
            boxShadow: (t) =>
              t.palette.mode === "dark"
                ? `0 0 32px 0 ${alpha(t.palette.primary.main, 0.28)}, 0 4px 16px 0 rgba(0, 0, 0, 0.3)`
                : `0 0 28px 0 ${alpha(t.palette.primary.main, 0.18)}, 0 4px 12px 0 ${alpha(t.palette.primary.main, 0.08)}`,
            color: "primary.main",
            fontSize: compact ? 22 : 28,
            mb: 0.5,
            transition: `transform ${COMPONENT.transitionNormal}, box-shadow ${COMPONENT.transitionNormal}`,
            "&:hover": {
              transform: "scale(1.05)",
              boxShadow: (t) =>
                t.palette.mode === "dark"
                  ? `0 0 40px 2px ${alpha(t.palette.primary.main, 0.38)}, 0 6px 20px 0 rgba(0, 0, 0, 0.4)`
                  : `0 0 36px 2px ${alpha(t.palette.primary.main, 0.26)}, 0 6px 16px 0 ${alpha(t.palette.primary.main, 0.12)}`,
            },
            "& svg": { fontSize: compact ? 22 : 28, color: "primary.main" },
          }}
        >
          {icon}
        </Box>
      ) : null}
      <Typography
        variant={compact ? "subtitle2" : "h6"}
        color="text.primary"
        sx={{
          fontWeight: 650,
          letterSpacing: "-0.015em",
          textWrap: "balance",
          lineHeight: 1.35,
        }}
      >
        {title}
      </Typography>
      {description ? (
        <Typography
          variant={compact ? "caption" : "body2"}
          color="text.secondary"
          sx={{
            maxWidth: compact ? 320 : 420,
            lineHeight: 1.6,
            textWrap: "balance",
          }}
        >
          {description}
        </Typography>
      ) : null}
      {action ? (
        <Box
          sx={{
            mt: compact ? 0.75 : 1.25,
            "& .MuiButton-root": {
              px: 2.25,
              py: 0.85,
              fontWeight: 600,
              fontSize: "0.875rem",
              boxShadow: (t) =>
                t.palette.mode === "dark"
                  ? `0 4px 14px -2px ${alpha(t.palette.primary.main, 0.4)}`
                  : `0 4px 14px -2px ${alpha(t.palette.primary.main, 0.25)}`,
              "&:hover": {
                transform: "translateY(-1px)",
              },
            },
          }}
        >
          {action}
        </Box>
      ) : null}
    </Stack>
  );
}

export function Kbd({
  children,
  sx,
}: {
  children: ReactNode;
  sx?: SxProps<Theme>;
}) {
  return (
    <Box
      component="kbd"
      sx={[
        {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          minWidth: 20,
          height: 20,
          px: 0.65,
          py: 0,
          fontFamily: mono,
          fontSize: "0.6875rem",
          fontWeight: 600,
          lineHeight: 1,
          borderRadius: `${COMPONENT.radiusChip}px`,
          border: "1px solid",
          borderColor: (t) =>
            t.palette.mode === "dark"
              ? "rgba(255, 255, 255, 0.12)"
              : "rgba(15, 23, 42, 0.14)",
          borderBottom: (t) =>
            t.palette.mode === "dark"
              ? "2px solid rgba(255, 255, 255, 0.22)"
              : "2px solid rgba(15, 23, 42, 0.22)",
          background: (t) =>
            t.palette.mode === "dark"
              ? "linear-gradient(180deg, rgba(255, 255, 255, 0.08) 0%, rgba(255, 255, 255, 0.03) 100%)"
              : `linear-gradient(180deg, ${PRIMITIVE.white} 0%, ${PRIMITIVE.slate[100]} 100%)`,
          boxShadow: (t) =>
            t.palette.mode === "dark"
              ? "inset 0 1px 0 0 rgba(255, 255, 255, 0.12), 0 1px 2px rgba(0, 0, 0, 0.4)"
              : "inset 0 1px 0 0 rgba(255, 255, 255, 0.9), 0 1px 2px rgba(15, 23, 42, 0.08)",
          color: (t) =>
            t.palette.mode === "dark"
              ? "rgba(255, 255, 255, 0.85)"
              : "rgba(15, 23, 42, 0.85)",
          whiteSpace: "nowrap",
          userSelect: "none",
          verticalAlign: "middle",
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {children}
    </Box>
  );
}
