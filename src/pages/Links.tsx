import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import { Stack, Typography } from '@/components/ui'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import { alpha, useTheme } from '@mui/material/styles'
import AddIcon from '@mui/icons-material/Add'
import AccountTreeIcon from '@mui/icons-material/AccountTree'
import BarChartIcon from '@mui/icons-material/BarChart'
import BoltIcon from '@mui/icons-material/Bolt'
import CheckIcon from '@mui/icons-material/Check'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import EditIcon from '@mui/icons-material/Edit'
import GridViewIcon from '@mui/icons-material/GridView'
import HubIcon from '@mui/icons-material/Hub'
import LinkIcon from '@mui/icons-material/Link'
import MenuBookIcon from '@mui/icons-material/MenuBook'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import PushPinIcon from '@mui/icons-material/PushPin'
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined'
import SearchIcon from '@mui/icons-material/Search'
import StickyNote2Icon from '@mui/icons-material/StickyNote2'
import StorageIcon from '@mui/icons-material/Storage'
import ViewListIcon from '@mui/icons-material/ViewList'
import WorkspacesIcon from '@mui/icons-material/WorkspacesOutlined'
import { EmptyState, SectionTitle } from '@/components/ui/bits'
import { useData } from '@/hooks'
import { fmt } from '@/utils/dates'
import { RESOURCE_LABEL, type Resource, type ResourceKind } from '@/types'
import { COMPONENT, PRIMITIVE, TYPOGRAPHY, mono } from '@/theme'

const KIND_ICON: Record<ResourceKind, React.ReactNode> = {
  report: <BarChartIcon />,
  notebook: <MenuBookIcon />,
  pipeline: <AccountTreeIcon />,
  lakehouse: <StorageIcon />,
  link: <LinkIcon />,
  note: <StickyNote2Icon />,
}

const KIND_COLOR: Record<ResourceKind, string> = {
  report: PRIMITIVE.amber[700],
  notebook: PRIMITIVE.blue[800],
  pipeline: PRIMITIVE.teal[700],
  lakehouse: PRIMITIVE.purple[600],
  link: PRIMITIVE.slate[500],
  note: PRIMITIVE.sky[700],
}

export function extractDomain(url: string): string {
  if (!url) return ''
  try {
    const u = new URL(url.startsWith('http') ? url : `https://${url}`)
    return u.hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export interface PlatformBadge {
  name: string
  color: string
}

export function getPlatformBadge(url: string): PlatformBadge | null {
  if (!url) return null
  const lower = url.toLowerCase()
  // SAP Systems (Fiori, S/4HANA, BTP, SAC, Ariba, Concur, SuccessFactors)
  if (
    lower.includes('sap.com') ||
    lower.includes('ondemand.com') ||
    lower.includes('sapanalytics.cloud') ||
    lower.includes('successfactors.com') ||
    lower.includes('concursolutions.com') ||
    lower.includes('ariba.com') ||
    lower.includes('fiori') ||
    lower.includes('s4hana')
  ) {
    return { name: 'SAP', color: PRIMITIVE.sap[500] }
  }
  // Microsoft Fabric & Power BI
  if (lower.includes('powerbi.com') || lower.includes('fabric.microsoft.com')) {
    return { name: 'Power BI', color: PRIMITIVE.amber[600] }
  }
  // Microsoft 365 (SharePoint, OneDrive, Teams, Office)
  if (
    lower.includes('sharepoint.com') ||
    lower.includes('office.com') ||
    lower.includes('teams.microsoft.com') ||
    lower.includes('onedrive')
  ) {
    return { name: 'M365', color: PRIMITIVE.sky[600] }
  }
  // Atlassian (Jira, Confluence)
  if (lower.includes('atlassian.net') || lower.includes('jira') || lower.includes('confluence')) {
    return { name: 'Atlassian', color: PRIMITIVE.blue[600] }
  }
  // Google Workspace
  if (lower.includes('docs.google.com') || lower.includes('drive.google.com')) {
    return { name: 'Google', color: PRIMITIVE.red[500] }
  }
  // Databricks / Snowflake
  if (lower.includes('databricks.com')) {
    return { name: 'Databricks', color: PRIMITIVE.red[600] }
  }
  if (lower.includes('snowflake.com')) {
    return { name: 'Snowflake', color: PRIMITIVE.sky[500] }
  }
  // Salesforce / ServiceNow
  if (lower.includes('salesforce.com') || lower.includes('force.com')) {
    return { name: 'Salesforce', color: PRIMITIVE.sky[600] }
  }
  if (lower.includes('service-now.com')) {
    return { name: 'ServiceNow', color: PRIMITIVE.emerald[600] }
  }
  // GitHub / GitLab
  if (lower.includes('github.com')) {
    return { name: 'GitHub', color: PRIMITIVE.slate[600] }
  }
  return null
}

export function detectKindFromUrl(url: string): ResourceKind | null {
  const lower = url.toLowerCase()
  if (
    lower.includes('powerbi.com') ||
    lower.includes('fabric.microsoft.com') ||
    lower.includes('sapanalytics.cloud') ||
    lower.includes('tableau.com') ||
    lower.includes('looker.com')
  ) {
    return 'report'
  }
  if (
    lower.includes('databricks.com') ||
    lower.includes('colab.research.google') ||
    lower.includes('jupyter')
  ) {
    return 'notebook'
  }
  if (
    lower.includes('datafactory.azure.com') ||
    lower.includes('airflow') ||
    lower.includes('pipeline') ||
    lower.includes('jenkins')
  ) {
    return 'pipeline'
  }
  if (
    lower.includes('lakehouse') ||
    lower.includes('synapse') ||
    lower.includes('snowflake.com') ||
    lower.includes('hanacloud')
  ) {
    return 'lakehouse'
  }
  if (
    lower.includes('notion.so') ||
    lower.includes('docs.google.com') ||
    lower.includes('confluence') ||
    lower.includes('sharepoint.com')
  ) {
    return 'note'
  }
  if (
    lower.includes('sap.com') ||
    lower.includes('ondemand.com') ||
    lower.includes('fiori') ||
    lower.includes('s4hana') ||
    lower.includes('successfactors') ||
    lower.includes('concur') ||
    lower.includes('ariba')
  ) {
    return 'link'
  }
  return null
}

const emptyDraft = (): Partial<Resource> => ({
  kind: 'link',
  title: '',
  url: '',
  workspace: '',
  notes: '',
  pinned: false,
})

export function Links() {
  const theme = useTheme()
  const { resources, addResource, updateResource, deleteResource } = useData()
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<ResourceKind | 'all'>('all')
  const [editing, setEditing] = useState<Resource | null>(null)
  const [draft, setDraft] = useState<Partial<Resource>>(emptyDraft)
  const [open, setOpen] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    return (localStorage.getItem('links_view_mode') as 'grid' | 'list') || 'grid'
  })
  const [groupByWorkspace, setGroupByWorkspace] = useState<boolean>(() => {
    return localStorage.getItem('links_group_ws') === 'true'
  })
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleCopy = (e: React.MouseEvent, id: string, url: string) => {
    e.stopPropagation()
    if (!url) return
    navigator.clipboard.writeText(url)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return resources
      .filter((r) => (kindFilter === 'all' ? true : r.kind === kindFilter))
      .filter((r) =>
        q
          ? r.title.toLowerCase().includes(q) ||
            r.workspace.toLowerCase().includes(q) ||
            r.notes.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.title.localeCompare(b.title, 'es'))
  }, [resources, query, kindFilter])

  const quickAccess = useMemo(() => {
    return [...resources]
      .filter((r) => Boolean(r.url))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
        if (a.lastOpenedAt && b.lastOpenedAt) return b.lastOpenedAt.localeCompare(a.lastOpenedAt)
        if (a.lastOpenedAt) return -1
        if (b.lastOpenedAt) return 1
        return 0
      })
      .slice(0, 6)
  }, [resources])

  const grouped = useMemo(() => {
    if (!groupByWorkspace) return null
    const map = new Map<string, Resource[]>()
    for (const r of filtered) {
      const ws = r.workspace?.trim() || 'General'
      if (!map.has(ws)) map.set(ws, [])
      map.get(ws)!.push(r)
    }
    return [...map.entries()]
  }, [filtered, groupByWorkspace])

  const startNew = () => {
    setEditing(null)
    setDraft(emptyDraft())
    setOpen(true)
  }

  const startEdit = (r: Resource) => {
    setEditing(r)
    setDraft({ ...r })
    setOpen(true)
  }

  const save = () => {
    if (!draft.title?.trim()) return
    if (editing) updateResource(editing.id, draft)
    else addResource({ ...draft, title: draft.title })
    setOpen(false)
  }

  const renderCard = (r: Resource) => {
    const color = KIND_COLOR[r.kind]
    const domain = extractDomain(r.url)
    const platform = getPlatformBadge(r.url)
    const accentColor = platform?.color ?? color

    return (
      <motion.div
        key={r.id}
        whileHover={{ y: -3, scale: 1.008 }}
        whileTap={{ scale: 0.99 }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        style={{ display: 'flex', flexDirection: 'column' }}
      >
        <Card
          sx={{
            p: 2,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
            borderRadius: `${COMPONENT.radiusDefault + 2}px`,
            background: (t) =>
              t.palette.mode === 'dark'
                ? `linear-gradient(145deg, ${alpha(accentColor, 0.09)} 0%, ${alpha(t.palette.background.paper, 0.92)} 42%)`
                : `linear-gradient(145deg, ${alpha(accentColor, 0.045)} 0%, ${t.palette.background.paper} 42%)`,
            border: '1px solid',
            borderColor: (t) => alpha(t.palette.divider, 0.85),
            position: 'relative',
            overflow: 'hidden',
            transition: 'border-color 200ms ease, box-shadow 200ms ease',
            '&:hover': {
              borderColor: alpha(accentColor, 0.45),
              boxShadow: (t) =>
                t.palette.mode === 'dark'
                  ? `0 14px 32px -4px rgba(0, 0, 0, 0.6), 0 0 0 1px ${alpha(accentColor, 0.22)}, 0 4px 16px ${alpha(accentColor, 0.12)}`
                  : `0 10px 28px -4px rgba(15, 23, 42, 0.1), 0 0 0 1px ${alpha(accentColor, 0.18)}, 0 4px 14px ${alpha(accentColor, 0.06)}`,
            },
            '&:hover .res-actions': { opacity: 1, transform: 'translateY(0)' },
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="flex-start">
            <Box
              sx={{
                color,
                bgcolor: alpha(color, 0.14),
                borderRadius: 2,
                p: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                border: '1px solid',
                borderColor: alpha(color, 0.24),
                boxShadow: `0 2px 8px ${alpha(color, 0.12)}`,
                '& svg': { fontSize: 20 },
              }}
            >
              {KIND_ICON[r.kind]}
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography
                variant="subtitle1"
                sx={{ fontWeight: 650, fontSize: '0.9rem', lineHeight: 1.35 }}
                noWrap
                title={r.title}
              >
                {r.title}
              </Typography>

              {/* Crisp Category & Kind Badges */}
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.5, flexWrap: 'wrap', gap: 0.5 }}>
                <Chip
                  size="small"
                  label={RESOURCE_LABEL[r.kind]}
                  sx={{
                    bgcolor: alpha(color, 0.12),
                    color,
                    border: `1px solid ${alpha(color, 0.3)}`,
                    height: 20,
                    fontSize: '0.6875rem',
                    fontWeight: 600,
                    letterSpacing: '0.01em',
                  }}
                />
                {platform ? (
                  <Chip
                    size="small"
                    label={platform.name}
                    sx={{
                      bgcolor: alpha(platform.color, 0.12),
                      color: platform.color,
                      borderColor: alpha(platform.color, 0.38),
                      borderWidth: 1,
                      borderStyle: 'solid',
                      height: 20,
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                    }}
                  />
                ) : null}
                {r.workspace ? (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={r.workspace}
                    sx={{
                      height: 20,
                      fontSize: '0.6875rem',
                      borderColor: 'divider',
                      color: 'text.secondary',
                    }}
                  />
                ) : null}
                {domain ? (
                  <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.6875rem' }} noWrap>
                    · {domain}
                  </Typography>
                ) : null}
              </Stack>
            </Box>

            {/* Smooth Hover Action: Pin */}
            <Tooltip title={r.pinned ? 'Quitar de fijados' : 'Fijar en Hoy'}>
              <IconButton
                size="small"
                onClick={() => updateResource(r.id, { pinned: !r.pinned })}
                aria-label={r.pinned ? 'Quitar de fijados' : 'Fijar'}
                sx={{
                  color: r.pinned ? 'warning.main' : 'text.disabled',
                  bgcolor: r.pinned ? alpha(theme.palette.warning.main, 0.12) : 'transparent',
                  width: 28,
                  height: 28,
                  borderRadius: 1.5,
                  transition: 'all 160ms ease',
                  '&:hover': {
                    color: 'warning.main',
                    bgcolor: alpha(theme.palette.warning.main, 0.18),
                  },
                }}
              >
                {r.pinned ? <PushPinIcon sx={{ fontSize: 16 }} /> : <PushPinOutlinedIcon sx={{ fontSize: 16 }} />}
              </IconButton>
            </Tooltip>
          </Stack>

          {r.notes ? (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                fontSize: '0.8125rem',
                lineHeight: 1.45,
              }}
            >
              {r.notes}
            </Typography>
          ) : null}

          <Box sx={{ flex: 1 }} />

          {/* Smooth Bottom Actions: Open Link, Copy URL, Edit, Delete */}
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ pt: 0.5 }}>
            {r.url ? (
              <>
                <Button
                  size="small"
                  variant="outlined"
                  component="a"
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  endIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}
                  onClick={() => updateResource(r.id, { lastOpenedAt: new Date().toISOString() })}
                  sx={{
                    textTransform: 'none',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    px: 1.25,
                    py: 0.25,
                    borderRadius: 1.5,
                    borderColor: (t) => alpha(t.palette.divider, 0.8),
                    color: 'text.primary',
                    '&:hover': {
                      borderColor: 'primary.main',
                      bgcolor: (t) => alpha(t.palette.primary.main, 0.08),
                    },
                  }}
                >
                  Abrir
                </Button>
                <Tooltip title={copiedId === r.id ? '¡Copiado!' : 'Copiar enlace'}>
                  <IconButton
                    size="small"
                    onClick={(e) => handleCopy(e, r.id, r.url)}
                    aria-label="Copiar enlace"
                    sx={{
                      width: 28,
                      height: 28,
                      borderRadius: 1.5,
                      color: copiedId === r.id ? 'success.main' : 'text.secondary',
                      bgcolor: copiedId === r.id ? alpha(theme.palette.success.main, 0.12) : 'transparent',
                      transition: 'all 160ms ease',
                      '&:hover': {
                        color: 'primary.main',
                        bgcolor: (t) => alpha(t.palette.primary.main, 0.08),
                      },
                    }}
                  >
                    {copiedId === r.id ? <CheckIcon sx={{ fontSize: 16 }} /> : <ContentCopyIcon sx={{ fontSize: 15 }} />}
                  </IconButton>
                </Tooltip>
              </>
            ) : (
              <Typography variant="caption" color="text.secondary">
                Sin enlace
              </Typography>
            )}

            <Box sx={{ flex: 1 }} />

            {r.lastOpenedAt ? (
              <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.6875rem' }}>
                {fmt(r.lastOpenedAt, 'd MMM')}
              </Typography>
            ) : null}

            <Stack
              direction="row"
              spacing={0.25}
              className="res-actions"
              sx={{
                opacity: 0,
                transform: 'translateY(2px)',
                transition: 'opacity 180ms ease, transform 180ms ease',
              }}
            >
              <Tooltip title="Editar">
                <IconButton
                  size="small"
                  onClick={() => startEdit(r)}
                  aria-label={`Editar ${r.title}`}
                  sx={{ width: 28, height: 28, borderRadius: 1.5 }}
                >
                  <EditIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Eliminar">
                <IconButton
                  size="small"
                  onClick={() => deleteResource(r.id)}
                  aria-label={`Eliminar ${r.title}`}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: 1.5,
                    '&:hover': { color: 'error.main', bgcolor: (t) => alpha(t.palette.error.main, 0.1) },
                  }}
                >
                  <DeleteIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            </Stack>
          </Stack>
        </Card>
      </motion.div>
    )
  }

  const renderRow = (r: Resource) => {
    const color = KIND_COLOR[r.kind]
    const domain = extractDomain(r.url)
    const platform = getPlatformBadge(r.url)
    const accentColor = platform?.color ?? color

    return (
      <Card
        key={r.id}
        sx={{
          p: 1.25,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          borderRadius: `${COMPONENT.radiusDefault}px`,
          transition: `all ${COMPONENT.transitionNormal}`,
          '&:hover': {
            borderColor: alpha(accentColor, 0.5),
            transform: 'translateY(-1px)',
            boxShadow: (t) =>
              t.palette.mode === 'dark'
                ? `0 6px 18px -2px rgba(0, 0, 0, 0.45), 0 0 0 1px ${alpha(accentColor, 0.2)}`
                : `0 4px 14px -2px rgba(15, 23, 42, 0.08), 0 0 0 1px ${alpha(accentColor, 0.15)}`,
          },
          '&:hover .res-actions': { opacity: 1, transform: 'translateY(0)' },
        }}
      >
        <Box
          sx={{
            color,
            bgcolor: alpha(color, 0.12),
            borderRadius: 1.25,
            p: 0.75,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            border: '1px solid',
            borderColor: alpha(color, 0.2),
            '& svg': { fontSize: 18 },
          }}
        >
          {KIND_ICON[r.kind]}
        </Box>

        <Box sx={{ minWidth: 0, flex: { xs: 1, sm: '0 1 240px' } }}>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Typography variant="subtitle2" sx={{ fontWeight: 650 }} noWrap title={r.title}>
              {r.title}
            </Typography>
            {platform ? (
              <Chip
                size="small"
                label={platform.name}
                sx={{
                  bgcolor: alpha(platform.color, 0.12),
                  color: platform.color,
                  height: 18,
                  fontSize: '0.6875rem',
                  fontWeight: 700,
                  px: 0.25,
                }}
              />
            ) : null}
          </Stack>
          {domain ? (
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.6875rem' }}>
              {domain}
            </Typography>
          ) : null}
        </Box>

        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ display: { xs: 'none', md: 'flex' }, flexShrink: 0 }}>
          <Chip
            size="small"
            label={RESOURCE_LABEL[r.kind]}
            sx={{
              bgcolor: alpha(color, 0.12),
              color,
              border: `1px solid ${alpha(color, 0.25)}`,
              height: 20,
              fontSize: '0.6875rem',
              fontWeight: 600,
            }}
          />
          {r.workspace ? (
            <Chip
              size="small"
              variant="outlined"
              label={r.workspace}
              sx={{ height: 20, fontSize: '0.6875rem', color: 'text.secondary' }}
            />
          ) : null}
        </Stack>

        {r.notes ? (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              display: { xs: 'none', lg: 'block' },
              flex: 1,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {r.notes}
          </Typography>
        ) : (
          <Box sx={{ flex: { xs: 0, lg: 1 } }} />
        )}

        {r.lastOpenedAt ? (
          <Typography variant="caption" color="text.disabled" sx={{ display: { xs: 'none', sm: 'block' }, flexShrink: 0 }}>
            {fmt(r.lastOpenedAt, 'd MMM')}
          </Typography>
        ) : null}

        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ ml: 'auto', flexShrink: 0 }}>
          {r.url ? (
            <>
              <Tooltip title={copiedId === r.id ? '¡Copiado!' : 'Copiar enlace'}>
                <IconButton
                  size="small"
                  onClick={(e) => handleCopy(e, r.id, r.url)}
                  sx={{
                    color: copiedId === r.id ? 'success.main' : 'text.secondary',
                    bgcolor: copiedId === r.id ? alpha(theme.palette.success.main, 0.12) : 'transparent',
                    width: 28,
                    height: 28,
                    borderRadius: 1.5,
                  }}
                >
                  {copiedId === r.id ? <CheckIcon sx={{ fontSize: 16 }} /> : <ContentCopyIcon sx={{ fontSize: 15 }} />}
                </IconButton>
              </Tooltip>
              <Button
                size="small"
                variant="outlined"
                component="a"
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                endIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}
                onClick={() => updateResource(r.id, { lastOpenedAt: new Date().toISOString() })}
                sx={{
                  textTransform: 'none',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  px: 1.25,
                  py: 0.25,
                  borderRadius: 1.5,
                }}
              >
                Abrir
              </Button>
            </>
          ) : null}

          <Tooltip title={r.pinned ? 'Quitar de fijados' : 'Fijar en Hoy'}>
            <IconButton
              size="small"
              onClick={() => updateResource(r.id, { pinned: !r.pinned })}
              sx={{
                color: r.pinned ? 'warning.main' : 'text.disabled',
                bgcolor: r.pinned ? alpha(theme.palette.warning.main, 0.1) : 'transparent',
                width: 28,
                height: 28,
                borderRadius: 1.5,
              }}
            >
              {r.pinned ? <PushPinIcon sx={{ fontSize: 16 }} /> : <PushPinOutlinedIcon sx={{ fontSize: 16 }} />}
            </IconButton>
          </Tooltip>

          <Stack
            direction="row"
            spacing={0.25}
            className="res-actions"
            sx={{
              opacity: { xs: 1, sm: 0 },
              transform: 'translateY(2px)',
              transition: 'opacity 180ms ease, transform 180ms ease',
            }}
          >
            <IconButton size="small" onClick={() => startEdit(r)} aria-label={`Editar ${r.title}`} sx={{ width: 28, height: 28, borderRadius: 1.5 }}>
              <EditIcon sx={{ fontSize: 16 }} />
            </IconButton>
            <IconButton
              size="small"
              onClick={() => deleteResource(r.id)}
              aria-label={`Eliminar ${r.title}`}
              sx={{
                width: 28,
                height: 28,
                borderRadius: 1.5,
                '&:hover': { color: 'error.main', bgcolor: (t) => alpha(t.palette.error.main, 0.1) },
              }}
            >
              <DeleteIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Stack>
        </Stack>
      </Card>
    )
  }

  const renderItems = (items: Resource[]) => {
    return (
      <AnimatePresence mode="wait">
        {viewMode === 'list' ? (
          <motion.div
            key="list"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <Stack spacing={1}>{items.map((r) => renderRow(r))}</Stack>
          </motion.div>
        ) : (
          <motion.div
            key="grid"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: 'repeat(2, 1fr)',
                  lg: 'repeat(3, 1fr)',
                  xl: 'repeat(4, 1fr)',
                },
              }}
            >
              {items.map((r) => renderCard(r))}
            </Box>
          </motion.div>
        )}
      </AnimatePresence>
    )
  }

  return (
    <Stack spacing={2.5}>
      {/* Barra de Filtros y Vistas */}
      <Card sx={{ p: 1.5 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
          <TextField
            fullWidth
            placeholder="Buscar enlace, herramienta, proyecto o nota..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />
          <ToggleButtonGroup
            size="small"
            exclusive
            value={kindFilter}
            onChange={(_, v) => v && setKindFilter(v as ResourceKind | 'all')}
            sx={{ flexWrap: 'wrap' }}
          >
            <ToggleButton value="all">Todo</ToggleButton>
            {(Object.keys(RESOURCE_LABEL) as ResourceKind[]).map((k) => (
              <ToggleButton key={k} value={k}>
                {RESOURCE_LABEL[k]}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
            {/* Selector de modo de vista: Cuadricula / Lista */}
            <ToggleButtonGroup
              size="small"
              exclusive
              value={viewMode}
              onChange={(_, v) => {
                if (v) {
                  setViewMode(v as 'grid' | 'list')
                  localStorage.setItem('links_view_mode', v)
                }
              }}
            >
              <ToggleButton value="grid" aria-label="Vista Cuadrícula">
                <Tooltip title="Vista Cuadrícula">
                  <GridViewIcon fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton value="list" aria-label="Vista Lista">
                <Tooltip title="Vista Lista Compacta">
                  <ViewListIcon fontSize="small" />
                </Tooltip>
              </ToggleButton>
            </ToggleButtonGroup>

            {/* Agrupar por Workspace / Categoria */}
            <Tooltip title={groupByWorkspace ? 'Ver sin agrupar' : 'Agrupar por categoría o espacio'}>
              <ToggleButton
                size="small"
                value="group"
                selected={groupByWorkspace}
                onChange={() => {
                  const next = !groupByWorkspace
                  setGroupByWorkspace(next)
                  localStorage.setItem('links_group_ws', String(next))
                }}
                sx={{ px: 1.25 }}
              >
                <WorkspacesIcon fontSize="small" sx={{ mr: { xs: 0, sm: 0.5 } }} />
                <Typography variant="caption" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                  Categoría
                </Typography>
              </ToggleButton>
            </Tooltip>

            <Button variant="contained" startIcon={<AddIcon />} onClick={startNew} sx={{ flexShrink: 0 }}>
              Añadir
            </Button>
          </Stack>
        </Stack>
      </Card>

      {/* Cinta de Accesos Rápidos */}
      {quickAccess.length > 0 ? (
        <Card sx={{ p: 1.25, bgcolor: alpha(theme.palette.background.paper, 0.6) }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ overflowX: 'auto', py: 0.25 }}>
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ color: 'warning.main', flexShrink: 0, mr: 0.5 }}>
              <BoltIcon fontSize="small" />
              <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Rápidos
              </Typography>
            </Stack>
            {quickAccess.map((r) => {
              const color = KIND_COLOR[r.kind]
              return (
                <Chip
                  key={r.id}
                  size="small"
                  icon={
                    <Box sx={{ color, display: 'flex', '& svg': { fontSize: 16 } }}>
                      {KIND_ICON[r.kind]}
                    </Box>
                  }
                  label={r.title}
                  clickable
                  component="a"
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => updateResource(r.id, { lastOpenedAt: new Date().toISOString() })}
                  sx={{
                    bgcolor: alpha(color, 0.08),
                    borderColor: alpha(color, 0.3),
                    borderWidth: 1,
                    borderStyle: 'solid',
                    fontWeight: 500,
                    fontSize: '0.75rem',
                    flexShrink: 0,
                    '&:hover': { bgcolor: alpha(color, 0.18) },
                  }}
                />
              )
            })}
          </Stack>
        </Card>
      ) : null}

      {resources.length === 0 ? (
        <Card sx={{ borderRadius: `${COMPONENT.radiusDefault}px` }}>
          <EmptyState
            icon={<HubIcon fontSize="inherit" />}
            title="Tu hub de accesos y recursos"
            description="Guarda aquí los accesos, herramientas y recursos que abres a diario: dashboards, portales corporativos, documentación, notebooks o sistemas clave."
            action={
              <Button variant="contained" startIcon={<AddIcon />} onClick={startNew}>
                Añadir el primero
              </Button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card sx={{ borderRadius: `${COMPONENT.radiusDefault}px` }}>
          <EmptyState
            icon={<SearchIcon fontSize="inherit" />}
            title="Sin resultados con estos filtros"
            description={
              query
                ? `No se encontraron recursos que coincidan con "${query}". Intenta ajustar la búsqueda o los filtros.`
                : 'No se encontraron recursos para la categoría seleccionada.'
            }
            action={
              <Button
                variant="outlined"
                startIcon={<SearchIcon />}
                onClick={() => {
                  setQuery('')
                  setKindFilter('all')
                }}
              >
                Limpiar filtros
              </Button>
            }
          />
        </Card>
      ) : (
        <Box>
          <SectionTitle>
            {filtered.length} {filtered.length === 1 ? 'acceso' : 'accesos'}
          </SectionTitle>

          {groupByWorkspace && grouped ? (
            <Stack spacing={3}>
              {grouped.map(([workspaceName, wsItems]) => (
                <Box key={workspaceName}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.25 }}>
                    <WorkspacesIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      {workspaceName}
                    </Typography>
                    <Chip
                      size="small"
                      label={wsItems.length}
                      sx={{
                        height: 20,
                        fontSize: TYPOGRAPHY.label.fontSize,
                        fontFamily: mono,
                        fontVariantNumeric: 'tabular-nums',
                        fontFeatureSettings: '"tnum" 1',
                        borderRadius: `${COMPONENT.radiusChip}px`,
                      }}
                    />
                  </Stack>
                  {renderItems(wsItems)}
                </Box>
              ))}
            </Stack>
          ) : (
            renderItems(filtered)
          )}
        </Box>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{editing ? 'Editar acceso' : 'Nuevo acceso'}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <TextField
              label="Título"
              value={draft.title ?? ''}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              autoFocus
              required
              fullWidth
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                label="Tipo"
                value={draft.kind ?? 'link'}
                onChange={(e) => setDraft({ ...draft, kind: e.target.value as ResourceKind })}
                slotProps={{ select: { displayEmpty: true } }}
                sx={{ minWidth: 170 }}
              >
                {(Object.keys(RESOURCE_LABEL) as ResourceKind[]).map((k) => (
                  <MenuItem key={k} value={k}>
                    {RESOURCE_LABEL[k]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Espacio / Proyecto / Entorno"
                value={draft.workspace ?? ''}
                onChange={(e) => setDraft({ ...draft, workspace: e.target.value })}
                fullWidth
                placeholder="ej. General, Proyectos, Operaciones, Herramientas..."
              />
            </Stack>

            {/* Sugerencias rápidas de Categorías / Espacios */}
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                Categorías sugeridas:
              </Typography>
              <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                {['General', 'Proyectos', 'Operaciones', 'Herramientas', 'Finanzas', 'Documentación', 'Clientes', 'Sistemas'].map((sug) => (
                  <Chip
                    key={sug}
                    label={sug}
                    size="small"
                    variant={draft.workspace === sug ? 'filled' : 'outlined'}
                    color={draft.workspace === sug ? 'primary' : 'default'}
                    clickable
                    onClick={() => setDraft({ ...draft, workspace: sug })}
                    sx={{ height: 22, fontSize: '0.7rem' }}
                  />
                ))}
              </Stack>
            </Box>

            <TextField
              label="URL"
              value={draft.url ?? ''}
              onChange={(e) => {
                const val = e.target.value
                const suggestedKind = detectKindFromUrl(val)
                if (suggestedKind && (!editing || draft.kind === 'link')) {
                  setDraft({ ...draft, url: val, kind: suggestedKind })
                } else {
                  setDraft({ ...draft, url: val })
                }
              }}
              fullWidth
              type="url"
              placeholder="https://..."
              helperText={
                draft.url && detectKindFromUrl(draft.url)
                  ? `Sugerencia: detectado como ${RESOURCE_LABEL[detectKindFromUrl(draft.url)!]}`
                  : undefined
              }
            />
            <TextField
              label="Notas y descripción"
              value={draft.notes ?? ''}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              multiline
              minRows={3}
              fullWidth
              placeholder="ej. Atajos, notas de acceso, horario de refresco, credenciales o instrucciones de uso..."
            />
            <Button
              variant={draft.pinned ? 'contained' : 'outlined'}
              startIcon={draft.pinned ? <PushPinIcon /> : <PushPinOutlinedIcon />}
              onClick={() => setDraft({ ...draft, pinned: !draft.pinned })}
              color={draft.pinned ? 'warning' : 'inherit'}
              sx={{ alignSelf: 'flex-start' }}
            >
              {draft.pinned ? 'Fijado en Hoy' : 'Fijar en Hoy'}
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          {editing ? (
            <Button
              color="error"
              startIcon={<DeleteIcon />}
              onClick={() => {
                deleteResource(editing.id)
                setOpen(false)
              }}
            >
              Eliminar
            </Button>
          ) : null}
          <Box sx={{ flex: 1 }} />
          <Button color="inherit" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button variant="contained" onClick={save} disabled={!draft.title?.trim()}>
            Guardar
          </Button>
        </DialogActions>
      </Dialog>

      <Typography variant="caption" color="text.secondary">
        Consejo: fija tus 3 o 4 accesos o herramientas principales para tenerlos a mano directamente en tu pantalla{' '}
        <Box component="span" sx={{ color: theme.palette.primary.main }}>
          Hoy
        </Box>{' '}
        y en la paleta de comandos (Ctrl+K).
      </Typography>
    </Stack>
  )
}
