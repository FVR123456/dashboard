import { useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Collapse from '@mui/material/Collapse'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import { alpha, useTheme } from '@mui/material/styles'
import { Stack, Typography } from '@/components/ui'
import AddTaskIcon from '@mui/icons-material/AddTask'
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined'
import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import FlagIcon from '@mui/icons-material/Flag'
import FolderOffOutlinedIcon from '@mui/icons-material/FolderOffOutlined'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import { addDays, format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Kbd } from '@/components/ui/bits'
import { useData } from '@/hooks'
import { dueLabel, parseCapture } from '@/utils/dates'
import { PRIORITY_COLOR, PRIORITY_TEXT_COLOR } from '@/theme'
import { PRIORITIES, PRIORITY_LABEL, type Priority, type TaskStatus } from '@/types'

interface Props {
  defaultStatus?: TaskStatus
  defaultProjectId?: string | null
  defaultPriority?: Priority
  defaultDueAt?: string | null
  placeholder?: string
  autoFocus?: boolean
  onCreated?: (id: string) => void
  onCancel?: () => void
}

export function QuickAdd({
  defaultStatus = 'todo',
  defaultProjectId = null,
  defaultPriority = 'medium',
  defaultDueAt = null,
  placeholder = 'Añadir tarea: "¿Qué hay que hacer?"',
  autoFocus = false,
  onCreated,
  onCancel,
}: Props) {
  const theme = useTheme()
  const mode = theme.palette.mode === 'dark' ? 'dark' : 'light'
  const { addTask, projects } = useData()
  const [value, setValue] = useState('')
  const [notes, setNotes] = useState('')
  const [showNotes, setShowNotes] = useState(false)

  // Modificadores manuales seleccionados mediante chips
  const [manualProjectId, setManualProjectId] = useState<string | null | undefined>(undefined)
  const [manualPriority, setManualPriority] = useState<Priority | undefined>(undefined)
  const [manualDueAt, setManualDueAt] = useState<string | null | undefined>(undefined)

  // Anclas de menús desplegables
  const [projAnchor, setProjAnchor] = useState<HTMLElement | null>(null)
  const [prioAnchor, setPrioAnchor] = useState<HTMLElement | null>(null)
  const [dateAnchor, setDateAnchor] = useState<HTMLElement | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)

  // Parseo inteligente en tiempo real
  const parsed = useMemo(() => (value.trim() ? parseCapture(value) : null), [value])

  const matchedProject = useMemo(() => {
    if (!parsed?.projectHint) return null
    const hint = parsed.projectHint.toLowerCase()
    return projects.find((p) => p.name.toLowerCase().startsWith(hint)) ?? null
  }, [parsed, projects])

  // Valores efectivos calculados (el override manual tiene prioridad sobre el texto parseado)
  const effectiveProjectId: string | null =
    manualProjectId !== undefined
      ? manualProjectId
      : matchedProject
        ? matchedProject.id
        : defaultProjectId

  const effectiveProject = useMemo(() => {
    if (!effectiveProjectId) return null
    return projects.find((p) => p.id === effectiveProjectId) ?? null
  }, [effectiveProjectId, projects])

  const effectivePriority: Priority =
    manualPriority !== undefined
      ? manualPriority
      : (parsed?.priority ?? defaultPriority)

  const effectiveDueAt: string | null =
    manualDueAt !== undefined
      ? manualDueAt
      : (parsed?.dueAt ?? defaultDueAt)

  const cleanTitle = useMemo(() => {
    if (!parsed) return value.trim()
    // Si escribió @proyecto pero no coincide con ningún proyecto existente y no se seleccionó manualmente,
    // retenemos la mención en el título para preservar el texto del usuario sin crear proyectos accidentales.
    if (parsed.projectHint && !matchedProject && manualProjectId === undefined) {
      return parsed.title ? `${parsed.title} @${parsed.projectHint}` : `@${parsed.projectHint}`
    }
    return (parsed.title || value).trim()
  }, [parsed, value, matchedProject, manualProjectId])

  const submit = () => {
    if (!cleanTitle) return

    const task = addTask({
      title: cleanTitle,
      notes: notes.trim(),
      status: defaultStatus,
      projectId: effectiveProjectId,
      tags: parsed?.tags ?? [],
      priority: effectivePriority,
      dueAt: effectiveDueAt,
    })

    // Resetear formulario
    setValue('')
    setNotes('')
    setShowNotes(false)
    setManualProjectId(undefined)
    setManualPriority(undefined)
    setManualDueAt(undefined)
    onCreated?.(task.id)
    inputRef.current?.focus()
  }

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.5,
        borderRadius: 2,
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: (t) => alpha(t.palette.divider, 0.9),
        boxShadow: (t) =>
          `0 1px 4px ${alpha(t.palette.common.black, t.palette.mode === 'dark' ? 0.3 : 0.04)}`,
        transition: 'border-color 150ms ease, box-shadow 150ms ease',
        '&:focus-within': {
          borderColor: 'primary.main',
          boxShadow: (t) =>
            `0 0 0 1px ${t.palette.primary.main}, 0 2px 8px ${alpha(t.palette.primary.main, 0.12)}`,
        },
      }}
    >
      {/* Input principal de título */}
      <TextField
        inputRef={inputRef}
        fullWidth
        autoFocus={autoFocus}
        value={value}
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
          }
          if (e.key === 'Escape') {
            setValue('')
            setNotes('')
            setShowNotes(false)
            onCancel?.()
          }
        }}
        variant="standard"
        slotProps={{
          input: {
            disableUnderline: true,
            startAdornment: (
              <InputAdornment position="start" sx={{ mr: 1, color: 'primary.main' }}>
                <AddTaskIcon fontSize="small" />
              </InputAdornment>
            ),
            endAdornment: value ? undefined : (
              <InputAdornment position="end">
                <Kbd>N</Kbd>
              </InputAdornment>
            ),
            sx: {
              fontSize: '0.9375rem',
              fontWeight: 500,
              py: 0.5,
            },
          },
        }}
      />

      {/* Campo opcional de notas / descripción */}
      <Collapse in={showNotes || Boolean(notes)}>
        <TextField
          fullWidth
          multiline
          minRows={2}
          maxRows={4}
          variant="standard"
          placeholder="Añadir notas o descripción adicional (opcional)..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          slotProps={{
            input: {
              disableUnderline: true,
              sx: {
                fontSize: '0.8125rem',
                color: 'text.secondary',
                py: 0.75,
                px: 1,
                bgcolor: (t) => alpha(t.palette.action.hover, 0.05),
                borderRadius: 1,
                mt: 0.75,
              },
            },
          }}
        />
      </Collapse>

      <Divider sx={{ my: 1.25, opacity: 0.6 }} />

      {/* Barra de herramientas para clasificar con 1 clic */}
      <Stack
        direction="row"
        spacing={0.75}
        alignItems="center"
        flexWrap="wrap"
        useFlexGap
      >
        {/* Selector de Proyecto */}
        <Chip
          size="small"
          variant="outlined"
          icon={
            effectiveProject ? (
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: effectiveProject.color,
                  ml: 1,
                }}
              />
            ) : (
              <FolderOutlinedIcon sx={{ fontSize: '15px !important' }} />
            )
          }
          label={effectiveProject ? effectiveProject.name : 'Sin proyecto'}
          onClick={(e) => setProjAnchor(e.currentTarget)}
          onDelete={effectiveProject ? () => setManualProjectId(null) : undefined}
          deleteIcon={<CloseIcon sx={{ fontSize: '14px !important' }} />}
          sx={{
            cursor: 'pointer',
            fontWeight: effectiveProject ? 600 : 400,
            borderColor: effectiveProject ? alpha(effectiveProject.color, 0.4) : 'divider',
            bgcolor: effectiveProject ? alpha(effectiveProject.color, 0.08) : undefined,
            '&:hover': {
              bgcolor: effectiveProject ? alpha(effectiveProject.color, 0.15) : 'action.hover',
            },
          }}
        />

        {/* Indicador sutil de proyecto no encontrado si se usó @hint sin coincidencia */}
        {parsed?.projectHint && !matchedProject && manualProjectId === undefined && (
          <Tooltip title={`No existe el proyecto "@${parsed.projectHint}". Se mantiene en el texto y no se creará un proyecto nuevo.`}>
            <Chip
              size="small"
              variant="outlined"
              color="warning"
              label={`@${parsed.projectHint} (no encontrado)`}
              onClick={(e) => setProjAnchor(e.currentTarget)}
              sx={{
                cursor: 'pointer',
                fontSize: '0.75rem',
                fontWeight: 500,
                borderColor: (t) => alpha(t.palette.warning.main, 0.4),
                bgcolor: (t) => alpha(t.palette.warning.main, 0.08),
                color: 'warning.main',
                '&:hover': {
                  bgcolor: (t) => alpha(t.palette.warning.main, 0.16),
                },
              }}
            />
          </Tooltip>
        )}

        {/* Selector de Criticidad / Prioridad */}
        <Chip
          size="small"
          variant="outlined"
          icon={
            <FlagIcon
              sx={{
                fontSize: '15px !important',
                color: `${PRIORITY_COLOR[effectivePriority]} !important`,
              }}
            />
          }
          label={PRIORITY_LABEL[effectivePriority]}
          onClick={(e) => setPrioAnchor(e.currentTarget)}
          sx={{
            cursor: 'pointer',
            fontWeight: 600,
            color: PRIORITY_TEXT_COLOR[mode][effectivePriority],
            borderColor: alpha(PRIORITY_COLOR[effectivePriority], 0.4),
            bgcolor: alpha(PRIORITY_COLOR[effectivePriority], 0.08),
            '&:hover': {
              bgcolor: alpha(PRIORITY_COLOR[effectivePriority], 0.16),
            },
          }}
        />

        {/* Selector de Fecha */}
        <Chip
          size="small"
          variant="outlined"
          icon={<CalendarTodayOutlinedIcon sx={{ fontSize: '14px !important' }} />}
          label={effectiveDueAt ? dueLabel(effectiveDueAt) : 'Sin fecha'}
          onClick={(e) => setDateAnchor(e.currentTarget)}
          onDelete={effectiveDueAt ? () => setManualDueAt(null) : undefined}
          deleteIcon={<CloseIcon sx={{ fontSize: '14px !important' }} />}
          sx={{
            cursor: 'pointer',
            fontWeight: effectiveDueAt ? 600 : 400,
            borderColor: effectiveDueAt ? 'primary.light' : 'divider',
            bgcolor: effectiveDueAt ? (t) => alpha(t.palette.primary.main, 0.08) : undefined,
            color: effectiveDueAt ? 'primary.main' : 'text.secondary',
            '&:hover': {
              bgcolor: effectiveDueAt
                ? (t) => alpha(t.palette.primary.main, 0.15)
                : 'action.hover',
            },
          }}
        />

        {/* Botón de notas */}
        <Tooltip title={showNotes ? 'Ocultar notas' : 'Añadir notas'}>
          <IconButton
            size="small"
            onClick={() => setShowNotes((v) => !v)}
            color={notes || showNotes ? 'primary' : 'default'}
            sx={{
              border: '1px solid',
              borderColor: notes ? 'primary.main' : 'divider',
              p: 0.5,
              borderRadius: 1.5,
            }}
          >
            <DescriptionOutlinedIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>

        {/* Tags detectados automáticamente */}
        {parsed?.tags.map((t) => (
          <Chip
            key={t}
            size="small"
            label={'#' + t}
            variant="outlined"
            sx={{ fontSize: '0.6875rem', height: 22 }}
          />
        ))}

        <Box sx={{ flex: 1 }} />

        {/* Botón de confirmación */}
        <Button
          variant="contained"
          size="small"
          onClick={submit}
          disabled={!cleanTitle}
          sx={{
            px: 2,
            py: 0.5,
            borderRadius: 1.5,
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.8125rem',
          }}
        >
          Añadir tarea
        </Button>
        {onCancel ? (
          <IconButton
            size="small"
            onClick={() => {
              setValue('')
              setNotes('')
              setShowNotes(false)
              onCancel()
            }}
            aria-label="Cancelar"
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        ) : null}
      </Stack>

      {/* Menú de Proyectos */}
      <Menu
        anchorEl={projAnchor}
        open={Boolean(projAnchor)}
        onClose={() => setProjAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 200, maxHeight: 320, borderRadius: 2 } } }}
      >
        <MenuItem
          selected={effectiveProjectId === null}
          onClick={() => {
            setManualProjectId(null)
            setProjAnchor(null)
          }}
        >
          <ListItemIcon>
            <FolderOffOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Sin proyecto" />
          {effectiveProjectId === null ? <CheckIcon fontSize="small" sx={{ ml: 1 }} /> : null}
        </MenuItem>
        <Divider />
        {projects
          .filter((p) => !p.archived)
          .map((p) => (
            <MenuItem
              key={p.id}
              selected={effectiveProjectId === p.id}
              onClick={() => {
                setManualProjectId(p.id)
                setProjAnchor(null)
              }}
            >
              <ListItemIcon>
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    bgcolor: p.color,
                  }}
                />
              </ListItemIcon>
              <ListItemText primary={p.name} />
              {effectiveProjectId === p.id ? <CheckIcon fontSize="small" sx={{ ml: 1 }} /> : null}
            </MenuItem>
          ))}
      </Menu>

      {/* Menú de Criticidad / Prioridad */}
      <Menu
        anchorEl={prioAnchor}
        open={Boolean(prioAnchor)}
        onClose={() => setPrioAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 170, borderRadius: 2 } } }}
      >
        {PRIORITIES.map((p) => (
          <MenuItem
            key={p}
            selected={effectivePriority === p}
            onClick={() => {
              setManualPriority(p)
              setPrioAnchor(null)
            }}
          >
            <ListItemIcon>
              <FlagIcon fontSize="small" sx={{ color: PRIORITY_COLOR[p] }} />
            </ListItemIcon>
            <ListItemText
              primary={
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: effectivePriority === p ? 700 : 500,
                    color: PRIORITY_COLOR[p],
                  }}
                >
                  {PRIORITY_LABEL[p]}
                </Typography>
              }
            />
            {effectivePriority === p ? <CheckIcon fontSize="small" sx={{ ml: 1 }} /> : null}
          </MenuItem>
        ))}
      </Menu>

      {/* Menú de Fecha de Vencimiento */}
      <Menu
        anchorEl={dateAnchor}
        open={Boolean(dateAnchor)}
        onClose={() => setDateAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 220, borderRadius: 2, p: 0.5 } } }}
      >
        <MenuItem
          onClick={() => {
            setManualDueAt(new Date().toISOString())
            setDateAnchor(null)
          }}
        >
          <ListItemIcon>
            <CalendarTodayOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="Hoy"
            secondary={format(new Date(), 'EEEE d MMM', { locale: es })}
          />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setManualDueAt(addDays(new Date(), 1).toISOString())
            setDateAnchor(null)
          }}
        >
          <ListItemIcon>
            <CalendarTodayOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="Mañana"
            secondary={format(addDays(new Date(), 1), 'EEEE d MMM', { locale: es })}
          />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setManualDueAt(addDays(new Date(), 3).toISOString())
            setDateAnchor(null)
          }}
        >
          <ListItemIcon>
            <CalendarTodayOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="En 3 días"
            secondary={format(addDays(new Date(), 3), 'EEEE d MMM', { locale: es })}
          />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setManualDueAt(addDays(new Date(), 7).toISOString())
            setDateAnchor(null)
          }}
        >
          <ListItemIcon>
            <CalendarTodayOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="Próxima semana"
            secondary={format(addDays(new Date(), 7), 'EEEE d MMM', { locale: es })}
          />
        </MenuItem>
        <Divider sx={{ my: 0.5 }} />
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
            Elegir otra fecha:
          </Typography>
          <TextField
            type="date"
            size="small"
            fullWidth
            slotProps={{
              input: {
                sx: { fontSize: '0.8125rem' },
              },
            }}
            onChange={(e) => {
              if (e.target.value) {
                const picked = new Date(e.target.value + 'T09:00:00')
                setManualDueAt(picked.toISOString())
                setDateAnchor(null)
              }
            }}
          />
        </Box>
        {effectiveDueAt ? (
          <>
            <Divider sx={{ my: 0.5 }} />
            <MenuItem
              onClick={() => {
                setManualDueAt(null)
                setDateAnchor(null)
              }}
              sx={{ color: 'error.main' }}
            >
              <ListItemText primary="Quitar fecha" />
            </MenuItem>
          </>
        ) : null}
      </Menu>
    </Paper>
  )
}
