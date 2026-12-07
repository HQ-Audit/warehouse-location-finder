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
  o?: 'h' | 'v'
}

export interface WebData {
  format: 'warehouse-location-web'
  map_ui?: 'focus-v1'
  v: number
  store: string
  store_name?: string
  theme?: 'st' | 'gs' | 'folder'
  default_floor?: string
  floor_selector?: boolean
  generated: string
  groups: GridGroup[]
  locations: LocationEntry[]
}
