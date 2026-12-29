import { paintRoadTiles } from './road-surfaces.js'
import { lookup } from './pack-layout.js'
import * as T from 'three'
import { random } from './world.js'

// Original 16-pixel tiles. The first twelve keep the material IDs of old projects.
export const COLS = 8,
  ROWS = 8,
  TEXEL = 16
let overrides = new Map()
let raw = null,
  sources = new Map()
export function packIndex() {
  return raw
}
export function useTiles(next, index = null, images = new Map()) {
  raw = index
  sources = images
  overrides = next
}
export function makeTiles(withOverrides = true) {
  const pixels = new Uint8ClampedArray(COLS * ROWS * 16 * 16 * 4)
  const rand = random(9471)
  let tile = 0
  function dot(x, y, c, shade = 1) {
    if (x < 0 || x > 15 || y < 0 || y > 15) return
    const q = 4 * ((tile % 8) * 16 + x + ((tile >> 3) * 16 + y) * 128)
    for (let j = 0; j < 3; j++) pixels[q + j] = ((c >> ((2 - j) * 8)) & 255) * shade
    pixels[q + 3] = 255
  }
  function rect(x, y, w, h, c, noise = 0) {
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) dot(x + i, y + j, c, 1 + noise * (rand() - 0.5))
  }
  function specks(n, c, len = 1) {
    for (let i = 0; i < n; i++)
      rect((rand() * 16) | 0, (rand() * 16) | 0, 1 + ((rand() * len) | 0), 1, c, 0.1)
  }
  function fill(c, n) {
    rect(0, 0, 16, 16, c, n)
  }
  const gray = (n) => n * 0x010101
  // Work in relative luminance so a shade chosen in the editor can be
  // applied to the same grain, joins and cut edges in all fourteen colours.
  function grain(n, noise = 0) {
    return gray(Math.max(0, Math.min(255, Math.round(n + noise * (rand() - 0.5)))))
  }
  function mottled(base, spread) {
    for (let i = 0; i < 16; i += 2)
      for (let j = 0; j < 16; j += 2) {
        const v = base + spread * (rand() - 0.5)
        rect(i, j, 2, 2, grain(v), 0.04)
      }
  }
  // Palettes are relative to the build colour. Each index corresponds to one
  // deliberate pixel, from a dark split in the board to a lit cut edge.
  function stamp(rows, palette) {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const n = parseInt(rows[y][x], 16)
        if (Number.isFinite(n)) dot(x, y, palette[n])
      }
  }
  function steps(...shades) {
    return shades.map(gray)
  }
  mottled(230, 23)
  specks(20, 0xfffcf5, 2)
  specks(12, 0xcac6bf, 2)
  tile = 1
  stamp(
    [
      '6655555554666566',
      '4444443332455444',
      '3344455442344333',
      '1111121110111111',
      '5542655555556655',
      '3442455543444444',
      '4452344444443334',
      '1110111121111111',
      '6566555555666255',
      '4444444333455244',
      '3355554444444233',
      '1111111111211011',
      '5555555266665555',
      '5554433244445555',
      '3444455244554443',
      '1121111011112111',
    ],
    steps(107, 145, 167, 198, 216, 234, 254),
  )
  tile = 2
  stamp(
    [
      '1423464235322253',
      '1523464235332253',
      '2523454135332253',
      '2532354134321353',
      '1532354124321453',
      '1432353224321462',
      '1422353234321462',
      '1422353243421352',
      '1422354243422352',
      '1323464243522352',
      '2313464233522352',
      '2313454234522353',
      '2312454234521353',
      '2422454234521353',
      '2422454235521353',
      '1423464235321353',
    ],
    steps(91, 124, 159, 187, 209, 234, 255),
  )
  tile = 3
  stamp(
    [
      '2666655666565566',
      '2544445445443344',
      '2544554444444434',
      '2544444334444544',
      '1544433444554444',
      '2543344455444433',
      '2333333233332323',
      '1111211111111111',
      '5666555625656566',
      '4444434425444445',
      '4554444425445544',
      '5444455424433444',
      '4445544425443443',
      '4444443325444444',
      '3333233324333333',
      '1111111101112111',
    ],
    steps(77, 104, 141, 174, 205, 225, 247),
  )
  tile = 4
  stamp(
    [
      '0111101111001110',
      '1655614655114521',
      '1544315432165431',
      '1433214321154321',
      '1222101210132211',
      '0111465115411142',
      '1561543154421542',
      '1441321153321441',
      '1321120122211321',
      '0111542111142111',
      '1651543165143164',
      '1541431154113143',
      '1431211143211123',
      '1321165112145211',
      '1111543101543211',
      '2541322111432115',
    ],
    steps(68, 102, 143, 170, 201, 224, 255),
  )
  tile = 5
  stamp(
    [
      '0111111211111110',
      '1245555555555421',
      '1353333333333351',
      '1535444544454351',
      '1535333333334351',
      '1535355555534351',
      '1535353334534351',
      '1535353434534351',
      '1535353434534351',
      '1535354434534351',
      '1535355555534351',
      '1535333333334351',
      '1535444555544351',
      '1453333333333451',
      '1235555555555321',
      '0111111111111110',
    ],
    [0x865434, 0xa7774c, 0xcb9964, 0xe3b66b, 0xfdd589, 0xffe6af],
  )
  tile = 6
  stamp(
    [
      '2412541035221453',
      '5313421033241032',
      '2123045321311542',
      '1305233204522431',
      '0543102025313210',
      '1420215412143045',
      '3254324310512542',
      '2135211034410533',
      '5012045123202134',
      '4415432532104512',
      '3243210445233310',
      '1302045214302153',
      '2054143110254432',
      '4242100521432110',
      '3121354320510345',
      '0432132213021424',
    ],
    [0x49534a, 0x697258, 0x879355, 0xafbd86, 0xd3db8e, 0xf2f9aa],
  )
  tile = 7
  // The pane is open in the walking view. The clear pixels are also used
  // to distinguish reflections and borders from areas that light at dusk.
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++) {
      const glint =
        (i + j === 7 && i >= 2 && i <= 5) ||
        (i + j === 10 && i >= 3 && i <= 7) ||
        (i + j === 23 && i >= 9 && i <= 13)
      dot(
        i,
        j,
        !i || !j
          ? 0x576868
          : i === 15 || j === 15
            ? 0x2d3f48
            : glint
              ? 0xeedffe
              : i + j > 15
                ? 0x7f919f
                : 0x9caebe,
      )
    }
  tile = 8
  mottled(230, 26)
  specks(30, 0xd3d7df, 2)
  tile = 9
  stamp(
    [
      '2222222332222222',
      '1111222222221111',
      '0000000000000000',
      '1333333333333331',
      '0144445555444410',
      '0144556655554410',
      '0145666666655410',
      '0145666666665410',
      '0145666666665410',
      '0145566666655410',
      '0144555666554410',
      '0144455555544410',
      '1333334444333331',
      '0000000000000000',
      '2222111111112222',
      '1111111111111111',
    ],
    [0x282731, 0x454451, 0x68595a, 0xb86529, 0xf89425, 0xffca41, 0xfff8ac],
  )
  tile = 10
  fill(0xc9b6a1, 0.3)
  for (let x of [0, 5, 10, 15]) rect(x, 0, 1, 16, 0x847267, 0.1)
  for (let y of [1, 12]) {
    rect(0, y, 16, 3, 0x695e54)
    rect(0, y, 16, 1, 0xb7abb0, 0.13)
    for (let x of [2, 13]) dot(x, y + 1, 0xe5e2c6)
  }
  tile = 11
  mottled(222, 32)
  for (let q = 0; q < 20; q++)
    rect(
      (rand() * 16) | 0,
      (rand() * 16) | 0,
      1 + (q % 3),
      1 + (q % 2),
      [0xf4fff3, 0x9ecfd1, 0xc2ded7, 0xb3babf][q % 4],
      0.15,
    )
  for (let v of [0, 8]) {
    rect(v, 0, 1, 16, 0x97b1af, 0.2)
    rect(0, v, 16, 1, 0x9eaeac, 0.2)
  }
  tile = 12
  fill(0xd1d3cb, 0.16)
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 16; y++) {
      const d = Math.abs(7.5 - x) + Math.abs(7.5 - y)
      if (d === 3 || d === 6 || d === 10) dot(x, y, 0xffebbe)
      else if (d === 4 || d === 9 || d === 13) dot(x, y, 0x775765)
    }
  tile = 13
  fill(0x392722)
  for (let y of [0, 8]) {
    let x = 0
    while (x < 16) {
      const w = 1 + ((rand() * 3) | 0),
        h = 4 + ((rand() * 3) | 0)
      rect(
        x,
        y + 7 - h,
        w,
        h,
        [0xa74437, 0x477599, 0x578354, 0xe5b14c, 0x754f82, 0xb45e3b][(rand() * 6) | 0],
        0.22,
      )
      rect(x, y + 6, w, 1, 0x51332e)
      dot(x, y + 8 - h, 0xffd185)
      x += w
    }
    rect(0, y + 7, 16, 1, 0xb37c43, 0.2)
  }
  tile = 14
  fill(0x626368, 0.22)
  rect(1, 1, 14, 13, 0x949491, 0.19)
  for (let y of [3, 9]) {
    rect(2, y, 12, 4, 0x3c3937)
    rect(3, y + 1, 10, 3, 0x242126)
  }
  for (let i = 3; i < 13; i++) rect(i, 10 + ((i * 7) % 3), 1, 1, 0xf58624)
  tile = 15
  fill(0x493122)
  rect(1, 1, 14, 14, 0xb57435, 0.12)
  rect(1, 1, 14, 1, 0xecac54)
  rect(1, 6, 14, 1, 0x4e301e)
  rect(6, 5, 4, 5, 0x352920)
  rect(7, 5, 2, 4, 0xd3cec4)
  tile = 16
  fill(0x57321e)
  rect(1, 1, 14, 14, 0xe4b36c)
  rect(2, 2, 12, 12, 0x6593b2)
  rect(4, 4, 3, 3, 0xffdb79)
  rect(2, 9, 12, 5, 0x365968)
  for (let i = 0; i < 12; i++) rect(i + 2, 10 - ((i * 7) % 5), 1, 1 + ((i * 7) % 5), 0x31534a)
  rect(3, 12, 10, 1, 0xab9047)
  tile = 17
  fill(0x582e29, 0.49)
  for (let i = 0; i < 16; i++) {
    const h = 5 + Math.floor(rand() * 11)
    rect(i, 16 - h, 1, h, 0xf0691b, 0.2)
    rect(i, (16 - h * 0.7) | 0, 1, 9, 0xffbd30, 0.22)
    rect(i, 13, 1, 3, 0xffec94)
  }
  tile = 18
  fill(0x776452, 0.18)
  rect(1, 1, 14, 14, 0xefe2ce, 0.17)
  for (let x of [2, 9]) {
    rect(x, 2, 5, 12, 0x987159)
    rect(x + 1, 3, 4, 11, 0xd1bd95, 0.17)
  }
  tile = 19
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      for (let x = 0; x < 16; x++) {
        const u = (x + i * 4) % 8
        dot(
          x,
          4 * i + j,
          !u || j === 3
            ? 0xffeddb
            : grain((u === 1 || !j ? 216 : 184) + (((i + x / 8) | 0) % 3) * 8, 26),
        )
      }
  tile = 20
  // The short butt joints align on both halves of a stair. Subtle
  // orange and umber streaks distinguish the roof from structural oak.
  stamp(
    [
      '6566655266555666',
      '4455443244455444',
      '4343444244433344',
      '1121111011121111',
      '5652666665555566',
      '4442344444334554',
      '3342443355444443',
      '1110112111111211',
      '5566665666555265',
      '4445444433444244',
      '3444444334444233',
      '1111211112111011',
      '6566655555266666',
      '5444433444244455',
      '3444455344244433',
      '1111121111011111',
    ],
    [0x784c35, 0x9b785c, 0xaf8b6a, 0xd4c0ac, 0xeedbc4, 0xfff2e3, 0xfffffb],
  )
  tile = 21
  fill(0x736d63, 0.35)
  specks(62, 0x97928b, 2)
  specks(18, 0xedc369, 2)
  tile = 22
  fill(0xe4e4e6, 0.12)
  for (let i = 0; i < 16; i++) {
    dot(i, i, 0xbab5b7)
    dot(i, 15 - i, 0xfefdfa)
  }
  tile = 23
  for (let i = 0; i < 16; i++) {
    let shade = 192 + rand() * 53
    for (let j = 0; j < 16; j++) {
      if (rand() < 0.3) shade = 170 + rand() * 81
      dot(i, j, j === 2 || j === 13 ? 0xad6a3c : j === 3 || j === 12 ? 0x854833 : grain(shade))
    }
  }
  tile = 24
  fill(0x72954e, 0.065)
  specks(56, 0x7f9f56, 2)
  specks(38, 0x678947, 2)
  specks(8, 0x9ead63)
  tile = 25
  fill(0x886b4c, 0.18)
  specks(45, 0x76573a, 2)
  specks(22, 0xa48b60, 2)
  for (let i = 0; i < 16; i++) rect(i, 0, 1, 3 + ((rand() * 3) | 0), 0x6a8f4c, 0.2)
  tile = 26
  // Separate, stepped blades leave open spaces between the grass tufts.
  for (const [x, h, f] of [
    [1, 6, -1],
    [3, 10, 1],
    [5, 7, -1],
    [7, 4, 0],
    [9, 9, 1],
    [11, 7, 0],
    [14, 5, -1],
  ]) {
    for (let k = 0; k < h; k++) {
      const dx = x + (k >= h - 3 ? f : 0)
      dot(dx, 15 - k, k < 2 ? 0x425f2b : k < h - 3 ? 0x669339 : 0x99b654)
      if (k < h - 2) dot(dx + 1, 15 - k, k < 3 ? 0x547833 : 0x759d42)
    }
  }
  const stems = [
    '.......21.......',
    '....3..21...4...',
    '...432.21..43...',
    '....43221.432...',
    '.....4321432....',
    '......32132.....',
    '.......212......',
    '.......21.......',
  ]
  const buds = [
    [
      '................',
      '.....55.........',
      '.....765..66....',
      '....878666956...',
      '....689999865...',
      '....57888865....',
      '.....567765.....',
      '......1521......',
    ],
    [
      '................',
      '.......99.......',
      '.....998899.....',
      '....98879889....',
      '....98767789....',
      '....58876785....',
      '.....567765.....',
      '......5215......',
    ],
    [
      '......88.8......',
      '.....898898.....',
      '....89977998....',
      '....98766789....',
      '....99766799....',
      '....89977998....',
      '.....898898.....',
      '......8218......',
    ],
  ]
  for (tile = 27; tile <= 29; tile++) {
    const shades = [
      [0x841d27, 0xb22124, 0xe53523, 0xff5947, 0xff9360],
      [0xcd6514, 0xf39c0b, 0xffc211, 0xffec32, 0xffffa1],
      [0xdbad57, 0xffad00, 0xffd635, 0xe5e2dc, 0xffffff],
    ][tile - 27]
    stamp([...buds[tile - 27], ...stems], [0, 0x265326, 0x468331, 0x6da937, 0x94ce44, ...shades])
  }
  tile = 30
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const v = rand()
      dot(
        x,
        y,
        v < 0.09 ? 0x8c633b : v < 0.25 ? 0xac8347 : v < 0.55 ? 0xb38c4a : v < 0.8 ? 0xc0995d : 0xc9a867,
      )
    }
  specks(10, 0x926339, 2)
  tile = 31
  fill(0xe4e0d4, 0.13)
  specks(15, 0xb5b8ae, 3)
  specks(8, 0x443c36, 4)
  // Furniture tiles are painted at their own scale so the small objects
  // read clearly from above. Cabinet and stove faces have separate tops.
  tile = 32
  fill(0x753827)
  for (let x of [1, 8]) {
    rect(x, 1, 7, 13, 0xc0a067)
    rect(x, 2, 6, 12, 0xffedb5, 0.08)
    for (let i = 4; i < 13; i += 2) rect(x + 1, i, (i % 3) + 2, 1, 0x92725c)
  }
  rect(8, 10, 1, 6, 0xc63734)
  tile = 33
  fill(0xe4c498, 0.07)
  rect(1, 1, 14, 14, 0x688393)
  rect(2, 2, 12, 12, 0xf6f0dc)
  rect(3, 3, 10, 10, 0xceb190)
  for (let [x, y, c] of [
    [4, 4, 0xb92927],
    [8, 7, 0xf59a1a],
    [8, 3, 0x8db43a],
    [3, 8, 0xda5033],
  ]) {
    rect(x, y, 5, 4, c, 0.12)
    rect(x + 1, y - 1, 3, 6, c, 0.1)
    rect(x + 1, y, 2, 1, 0xffdca2)
    dot(x + 3, y - 1, 0x53752f)
  }
  tile = 34
  fill(0x864028, 0.12)
  rect(1, 1, 14, 14, 0xdb8d42, 0.12)
  rect(2, 2, 12, 12, 0xffcf70, 0.09)
  for (let y of [4, 8, 12]) for (let x = 3; x < 13; x++) dot(x, y - (x % 3), 0xc47332)
  tile = 35
  fill(0x4e301e)
  rect(1, 1, 14, 14, 0xab6728, 0.18)
  rect(1, 1, 14, 1, 0xecac54)
  rect(1, 6, 14, 1, 0x663617)
  tile = 36
  fill(0x8d7168, 0.1)
  rect(1, 1, 14, 14, 0xd4bea3, 0.1)
  rect(2, 2, 12, 12, 0xf6eadb, 0.12)
  for (let i = 0; i < 16; i++) {
    dot(0, i, 0x63484a)
    dot(i, 0, 0x63484a)
    if (i % 3 === 0) {
      dot(i, 2, 0xa18977)
      dot(i, 13, 0xa18977)
    }
  }
  tile = 37
  fill(0x6d5443, 0.11)
  rect(1, 1, 14, 14, 0xd4c0a3, 0.1)
  for (let y = 2; y < 15; y += 6) {
    rect(2, y, 12, 6, 0x7a675e)
    rect(3, y + 1, 10, 4, 0xf8e2c7, 0.19)
    rect(6, y + 2, 4, 2, 0x463d38)
    rect(7, y + 2, 2, 1, 0xffc143)
  }
  tile = 38
  fill(0x3e3531, 0.15)
  rect(2, 2, 12, 12, 0xe37528, 0.16)
  rect(3, 3, 10, 10, 0xffbc43, 0.08)
  rect(5, 4, 6, 8, 0xfffaac, 0.1)
  for (let k of [1, 13]) for (let j of [1, 13]) rect(k, j, 2, 2, 0x9b7d41)
  tile = 39
  fill(0x492c21, 0.13)
  rect(1, 1, 14, 14, 0xdca450)
  rect(2, 2, 12, 12, 0xe3ce93, 0.11)
  for (let i = 0; i < 11; i++) {
    rect(2 + i, 3 + Math.abs(i - 6), 2, 3, 0x7ea663, 0.14)
    rect(4 + (i % 6), 4 + (i % 8), 1, 2, 0x5796a0)
  }
  rect(10, 9, 3, 1, 0x963735)
  rect(11, 8, 1, 3, 0x963735)
  tile = 40
  fill(0x777472, 0.22)
  rect(1, 1, 14, 14, 0x555453, 0.13)
  for (let a of [2, 9])
    for (let b of [2, 9]) {
      rect(a, b, 5, 5, 0x312c29)
      rect(a + 1, b + 1, 3, 3, 0xdc6134)
      dot(a + 2, b + 2, 0xffb040)
    }
  tile = 41
  fill(0xe8c698, 0.15)
  rect(1, 1, 14, 14, 0x586673)
  rect(2, 2, 12, 12, 0xffefbf)
  rect(3, 3, 10, 10, 0xd39844, 0.09)
  rect(4, 4, 8, 8, 0x6d3522, 0.18)
  rect(5, 5, 2, 4, 0x996145)
  tile = 42
  fill(0x99512e, 0.11)
  rect(0, 0, 16, 5, 0x592c27)
  rect(0, 1, 16, 3, 0xe89353, 0.1)
  rect(0, 12, 16, 2, 0xd9873d)
  rect(0, 15, 16, 1, 0x632f21)
  tile = 43
  fill(0xac9f87, 0.22)
  rect(2, 2, 12, 12, 0x423e38, 0.15)
  for (let x = 2; x < 15; x += 3) rect(x, 3, 2, 10, 0xb8a293, 0.13)
  tile = 44
  fill(0x492b21)
  rect(1, 1, 14, 14, 0x855029, 0.16)
  for (let i = 1; i < 15; i += 4) rect(1, i, 14, 1, 0xca853f)
  for (let i = 1; i < 15; i++) {
    dot(i, i, 0x4c261c)
    dot(i, 15 - i, 0x4c261c)
  }
  tile = 45
  fill(0xece9ed, 0.11)
  for (let y of [0, 1, 14, 15]) rect(0, y, 16, 1, 0x876f66, 0.13)
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 16; y++) {
      const d = Math.abs(7.5 - x) + Math.abs(7.5 - y)
      if (d === 3 || d === 7 || d === 11) dot(x, y, 0xac9995)
    }
  tile = 46
  fill(0x467c32, 0.27)
  for (let i = 0; i < 7; i++) {
    const x = 1 + ((i * 5) % 14),
      y = 1 + ((i * 3) % 14)
    rect(x - 1, y - 1, 4, 4, i % 2 ? 0xef9891 : 0xffe6cd, 0.14)
    rect(x, y, 2, 2, 0xf4a229)
  }
  tile = 47
  fill(0x479cbd, 0.2)
  for (let i = 0; i < 25; i++) {
    const x = (i * 7) % 16,
      y = (i * 3 + i * i) % 16
    rect(x, y, 1 + (i % 4), 1, i % 3 ? 0x74c9de : 0xb1e5ea, 0.11)
  }
  // Distinct edge and top faces for small furniture and a set of floor finishes.
  tile = 48
  fill(0xeedbbd, 0.08)
  for (const a of [1, 12]) rect(0, a, 16, 2, 0x437987)
  for (let i = 0; i < 16; i++) dot(i, 6 + Math.abs((i % 8) - 4), 0x6da0a8)
  rect(0, 15, 16, 1, 0x553727)
  tile = 49
  fill(0x986039, 0.18)
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++) rect(j * 5 - (i % 2) * 2, i * 3, 4, 2, 0xe6a24e, 0.18)
  rect(0, 0, 16, 2, 0x713625)
  tile = 50
  fill(0x8b4329, 0.08)
  rect(0, 2, 16, 12, 0xffe6bc, 0.09)
  for (const y of [5, 8, 11]) rect(0, y, 16, 1, 0xce995a)
  rect(7, 7, 2, 8, 0xb12f27)
  tile = 51
  fill(0xe8ecde, 0.1)
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 16; y++) {
      const d = Math.abs(7.5 - x) + Math.abs(7.5 - y)
      if (d === 3 || d === 6 || d === 10 || x === 0 || y === 0) dot(x, y, 0x225080)
      if (d === 4 || d === 12) dot(x, y, 0x65a0c2)
      if (d < 3) dot(x, y, 0xc88b37)
    }
  tile = 52
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++) {
      const dir = i >> 3 === j >> 3
      const v = (dir ? i : j) % 8
      dot(i, j, gray(v % 4 === 0 ? 146 : v % 4 === 1 ? 238 : v < 4 ? 195 : 218), 0.91 + 0.18 * rand())
    }
  tile = 53
  fill(0x755b49, 0.13)
  for (let a of [0, 8])
    for (let b of [0, 8]) {
      rect(a + 1, b + 1, 7, 7, 0xf3c069, 0.14)
      rect(a + 2, b + 2, 5, 5, a === b ? 0x338677 : 0x9e4735, 0.12)
      rect(a + 3, b + 3, 3, 3, 0xffe7b6, 0.14)
      dot(a + 4, b + 4, 0x683c3b)
    }
  tile = 54
  fill(0xaaa9a1, 0.12)
  for (let i = 1; i <= 13; i += 4)
    for (let y = 1; y <= 13; y += 4) rect(i, y, 3, 3, (i + y) & 4 ? 0x659794 : 0x31535a, 0.14)
  tile = 55
  fill(0x836044, 0.15)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) rect(i * 8 + 1, j * 8 + 1, 7, 7, 0xd78f66, 0.13)
  tile = 56
  fill(0xe5e2d8, 0.1)
  for (let x = 0; x < 16; x++) {
    dot(x, 0, 0x95928e)
    dot(0, x, 0x99978c)
    dot(x, (x * 2 + Math.floor(x / 4) * 3) % 16, 0xcbc8bf)
  }
  tile = 57
  fill(0x3c4047, 0.24)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      rect(i * 8 + 1, j * 8 + 1, 7, 7, 0x656773, 0.17)
      rect(i * 8 + 1, j * 8 + 1, 7, 1, 0x858591, 0.1)
    }
  for (tile = 58; tile <= 59; tile++) {
    fill(tile === 58 ? 0x494850 : 0xf1dfb6, 0.08)
    for (let i = 0; i < 16; i++) {
      dot(0, i, 0x8b7b6d)
      dot(i, 0, 0x8b7b6d)
    }
  }
  tile = 60
  fill(0x4b2d23, 0.14)
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 16; y++) {
      const r = Math.hypot(x - 7.5, y - 7.5)
      if (r < 7.5) dot(x, y, r > 6 ? 0xd4a253 : 0xffe7ac)
      if (r > 4 && r < 6 && (x === 8 || y === 8)) dot(x, y, 0x855634)
    }
  rect(8, 4, 1, 5, 0x3e241e)
  rect(8, 8, 4, 1, 0x453526)
  tile = 61
  fill(0x67513a, 0.12)
  for (let x of [1, 14]) rect(x, 0, 1, 16, 0xffca74)
  for (let y of [2, 13]) rect(0, y, 16, 1, 0xe69d4a)
  tile = 62
  fill(0xe6e1d5, 0.13)
  for (let i = 0; i < 16; i++) {
    rect(i, 0, 1, 2, 0x68505a)
    rect(i, 14, 1, 2, 0x68505a)
    dot(i, 5 + (i % 2), 0x99827b)
    dot(i, 10 - (i % 2), 0x99827b)
  }
  tile = 63
  fill(0x89593b, 0.18)
  for (let x = 0; x < 16; x += 4) rect(x, 0, 1, 16, 0x4d3023)
  for (let y of [1, 12]) {
    rect(0, y, 16, 2, 0x464448)
    dot(3, y, 0xcfcaba)
    dot(12, y, 0xcfcaba)
  }
  if (!withOverrides) return pixels
  for (const [index, source] of overrides) {
    for (let i = 0; i < 16; i++) {
      const offset = 4 * ((index % 8) * 16 + 128 * ((index >> 3) * 16 + i))
      pixels.set(source.subarray(i * 64, (i + 1) * 64), offset)
    }
  }
  return pixels
}
// The landscape keeps its compact atlas. Each distinct block texture in
// a pack has its own cell on the model, including related species of wood.
export function modelPixels(terrain = false) {
  const base = makeTiles()
  if (!raw && !terrain) return base
  const pixels = new Uint8ClampedArray(256 * 256 * 4)
  for (let id = 0; id < 64; id++) {
    for (let i = 0; i < 16; i++) {
      const src = 4 * ((id % 8) * 16 + 128 * ((id >> 3) * 16 + i))
      const dest = 4 * ((id % 16) * 16 + 256 * ((id >> 4) * 16 + i))
      pixels.set(base.subarray(src, src + 64), dest)
    }
  }
  for (const [id, p] of sources)
    for (let i = 0; i < 16; i++) {
      const dest = 4 * ((id % 16) * 16 + 256 * ((id >> 4) * 16 + i))
      pixels.set(p.subarray(i * 64, i * 64 + 64), dest)
    }
  if (terrain) paintRoadTiles(pixels, raw, overrides.size ? makeTiles(false) : base)
  return pixels
}
export function sampleTile(tiles, number, color, finish) {
  const c = document.createElement('canvas')
  c.width = c.height = 16
  const ctx = c.getContext('2d')
  const image = ctx.createImageData(16, 16)
  const direct = sources.get(lookup(raw, number, color, number, -1, false, finish))
  if (direct) {
    image.data.set(direct)
    ctx.putImageData(image, 0, 0)
    return c
  }
  const tint = color.match(/../g).map((s) => parseInt(s, 16) / 255)
  for (let k = 0; k < 256; k++) {
    const start = 4 * ((number % 8) * 16 + (k % 16) + 128 * ((number >> 3) * 16 + (k >> 4)))
    for (let j = 0; j < 3; j++) image.data[k * 4 + j] = tiles[start + j] * tint[j]
    image.data[k * 4 + 3] = tiles[start + 3]
  }
  ctx.putImageData(image, 0, 0)
  return c
}
export function surfaces(model = false, terrain = false) {
  const can = document.createElement('canvas')
  const side = terrain || (model && raw) ? 256 : 128
  can.width = can.height = side
  const c = can.getContext('2d')
  c.putImageData(new ImageData(terrain || model ? modelPixels(terrain) : makeTiles(), side, side), 0, 0)
  const map = new T.CanvasTexture(can)
  map.magFilter = T.NearestFilter
  map.minFilter = T.NearestMipmapLinearFilter
  return map
}
