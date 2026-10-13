import MuiStack, { type StackProps } from '@mui/material/Stack'
import MuiTypography, { type TypographyProps } from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'
import type { CSSProperties } from 'react'

/**
 * Capa fina sobre MUI: en v9 los "system props" (alignItems, justifyContent,
 * flexWrap, display...) ya no viajan como props sueltas, hay que pasarlas por
 * `sx`. Estos wrappers los aceptan y los reenvian a `sx` para que el JSX de la
 * app siga leyendose como layout y no como objetos de estilo.
 */

type Layout = {
  alignItems?: CSSProperties['alignItems'] | Record<string, unknown>
  justifyContent?: CSSProperties['justifyContent'] | Record<string, unknown>
  flexWrap?: CSSProperties['flexWrap']
  gap?: number | string | Record<string, unknown>
}

export function Stack({ alignItems, justifyContent, flexWrap, gap, sx, ...rest }: StackProps & Layout) {
  const layout = { alignItems, justifyContent, flexWrap, gap } as SxProps<Theme>
  return <MuiStack sx={[layout, ...(Array.isArray(sx) ? sx : [sx])] as SxProps<Theme>} {...rest} />
}

type TextLayout = {
  display?: CSSProperties['display'] | Record<string, unknown>
  fontWeight?: CSSProperties['fontWeight']
  fontSize?: CSSProperties['fontSize']
}

export function Typography({ display, fontWeight, fontSize, sx, ...rest }: TypographyProps & TextLayout) {
  const layout = { display, fontWeight, fontSize } as SxProps<Theme>
  return <MuiTypography sx={[layout, ...(Array.isArray(sx) ? sx : [sx])] as SxProps<Theme>} {...rest} />
}
