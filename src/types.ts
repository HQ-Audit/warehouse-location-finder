export interface SpaceObject {
  x: number
  y: number
  c: string
  s?: number
  dx?: number
  dy?: number
  r?: number
  fw?: number
  fh?: number
  ox?: number
  oy?: number
  b?: number
  fx?: boolean
  fy?: boolean
}

export interface GridGroup {
  id: string
  name: string
  floor?: string
  n: number
  cols?: number
  rows?: number
  ar?: number
  box_depth?: number
  box_size_mode?: 'spacing'
  view_bounds?: [number, number, number, number]
  cells: [number, number][]
  passages: [number, number][]
  objects: SpaceObject[]
  outline?: [number, number][]
  outlines?: [number, number][][]
  voids?: [number, number][][]
  dividers?: [[number, number], [number, number]][]
  decorations?: MapDecoration[]
}

export type MapDecoration = {
  kind: 'stock'; channel: 'st' | 'gs'; label: string
  points: [number, number][]; x: number; y: number
  label_size?: number
} | {
  kind: 'logo'; key: string; label: string; style: string
  x: number; y: number; width: number; height: number; angle: number
  opacity?: number
} | {
  kind: 'space'; channel: string; label: string; name?: string
  points: [number, number][]; x: number; y: number
  fill?: string; stroke?: string; label_size?: number
} | {
  kind: 'wall_fill'; channel: string; fill?: string
  points: [number, number][]
}

export interface LocationEntry {
  id: string
  k: string[]
  g: string
  x: number
  y: number
  w: string
  f: string
  no: string
  box?: [number, number][]
  box_display_size?: [number, number]
  box_clipped?: boolean
  box_polygon?: boolean
  mx?: number
  my?: number
  o?: 'h' | 'v'
}

export interface WebData {
  format: 'warehouse-location-web'
  map_ui?: 'focus-v1'
  v: number
  store: string
  store_name?: string
  theme?: 'st' | 'gs' | 'folder' | 'gsa'
  output_theme?: 'folder' | 'folder-highlight' | 'gsa'
  folder_badges?: Partial<Record<'folder' | 'folder-highlight', string>>
  default_floor?: string
  floor_selector?: boolean
  generated: string
  decoration_logos?: Record<string, string>
  groups: GridGroup[]
  locations: LocationEntry[]
}
