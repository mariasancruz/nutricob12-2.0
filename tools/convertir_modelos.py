"""Convierte los .obj originales (≈ 74 MB) en archivos .js ligeros para la web.

Uso:  python convertir_modelos.py CARPETA_CON_LOS_OBJ CARPETA_DE_SALIDA
Requiere:  pip install numpy fast-simplification

Proteínas: descarta las copias duplicadas y las líneas auxiliares, reduce los
triángulos de cada cadena y guarda las coordenadas como enteros de 16 bits.
B12: convierte esferas y cilindros en una lista de átomos y enlaces.
"""
import sys, glob, json, base64, collections
import numpy as np
import fast_simplification

def leer_obj(ruta):
    """Devuelve (vértices, objetos) de un archivo .obj."""
    V, objetos = [], []
    for linea in open(ruta):
        if linea[:2] == 'v ':
            V.append(linea.split()[1:4])
        elif linea[:2] == 'o ':
            objetos.append({'nombre': linea[2:].strip(), 'caras': []})
        elif linea[:2] == 'f ':
            i = [int(t.split('/')[0]) - 1 for t in linea.split()[1:]]
            for k in range(1, len(i) - 1):          # triangula polígonos
                objetos[-1]['caras'].append((i[0], i[k], i[k + 1]))
    return np.array(V, float), objetos

def pieza(V, obj):
    """Aísla los vértices y caras de un objeto."""
    usados, caras = np.unique(np.array(obj['caras']), return_inverse=True)
    return V[usados], caras.reshape(-1, 3)

def b64(a):
    return base64.b64encode(a.tobytes()).decode()

def guardar(salida, clave, datos, nota):
    with open(f'{salida}/{clave}.js', 'w') as f:
        f.write(f'/* {nota}\n   Archivo generado por tools/convertir_modelos.py: son datos, no se edita a mano. */\n')
        f.write('window.NC12_MODELOS = window.NC12_MODELOS || {};\n')
        f.write(f'window.NC12_MODELOS.{clave} = {json.dumps(datos, separators=(",", ":"))};\n')

def proteina(ruta, clave, salida, total=72000):
    V, objetos = leer_obj(ruta)
    cadenas, vistas = [], []
    for o in objetos:
        if len(o['caras']) < 20000:                 # líneas y piezas auxiliares
            continue
        P, F = pieza(V, o)
        firma = np.r_[P.mean(0), np.ptp(P, axis=0)]
        if any(np.abs(firma - s).max() < 0.5 for s in vistas):   # copia duplicada
            continue
        vistas.append(firma)
        cadenas.append((P, F))
    todo = np.vstack([P for P, _ in cadenas])
    centro = (todo.max(0) + todo.min(0)) / 2
    radio = np.linalg.norm(todo - centro, axis=1).max()
    datos = []
    for P, F in cadenas:
        reduccion = max(0, 1 - (total / len(cadenas)) / len(F))
        P2, F2 = fast_simplification.simplify(P.astype(np.float32), F.astype(np.int32), reduccion)
        assert len(P2) < 65536
        q = np.round((P2 - centro) / radio * 32000).astype('<i2')
        datos.append({'v': b64(q), 'f': b64(F2.astype('<u2'))})
    guardar(salida, clave, {'cadenas': datos}, f'Superficie 3D de {clave}: {len(datos)} cadenas')
    print(clave, len(datos), 'cadenas')

def vitamina(ruta, salida):
    V, objetos = leer_obj(ruta)
    esferas, cilindros = [], []
    for o in objetos:
        P, _ = pieza(V, o)
        if 'Sphere' in o['nombre']:
            esferas.append(((P.max(0) + P.min(0)) / 2, np.ptp(P, axis=0).max()))
        else:
            cilindros.append(P)
    C = np.array([c for c, _ in esferas])
    # Cada cilindro es medio enlace: un extremo toca un átomo y el otro el punto medio
    medios = collections.defaultdict(list)
    for P in cilindros:
        c = P.mean(0)
        eje = np.linalg.svd(P - c)[2][0]
        t = (P - c) @ eje
        a, b = c + eje * t.min(), c + eje * t.max()
        if np.linalg.norm(C - a, axis=1).min() > np.linalg.norm(C - b, axis=1).min():
            a, b = b, a
        atomo = int(np.linalg.norm(C - a, axis=1).argmin())
        medios[0].append((atomo, b))
    extremos = [x for grupo in medios.values() for x in grupo]
    enlaces, libres = set(), list(range(len(extremos)))
    while libres:                                    # empareja los dos medios enlaces
        i = libres.pop()
        j = min(libres, key=lambda k: np.linalg.norm(extremos[i][1] - extremos[k][1]))
        if np.linalg.norm(extremos[i][1] - extremos[j][1]) < 0.15:
            libres.remove(j)
            enlaces.add(tuple(sorted((extremos[i][0], extremos[j][0]))))
    vec = collections.defaultdict(set)
    for a, b in enlaces:
        vec[a].add(b); vec[b].add(a)
    # Elemento químico según tamaño de la esfera y número de vecinos
    el = []
    for i, (c, d) in enumerate(esferas):
        el.append('H' if d < 0.8 else 'X')
    metal = int(np.argmax([d for _, d in esferas]))   # el cobalto es la esfera mayor
    el[metal] = 'Co'
    for i, (c, d) in enumerate(esferas):
        if el[i] == 'X' and d >= 0.95:
            el[i] = 'C'
    for i in range(len(C)):
        if el[i] != 'X':
            continue
        n = len(vec[i])
        if n == 4 and all(esferas[k][1] < 0.95 and el[k] != 'H' for k in vec[i]):
            el[i] = 'P'                              # fósforo: rodeado de 4 oxígenos
        elif n >= 3 or metal in vec[i]:
            el[i] = 'N'                              # incluye los N unidos al cobalto
        else:
            el[i] = 'O'
    for i in range(len(C)):                          # N aromático sin hidrógeno
        k = list(vec[i])
        if el[i] == 'O' and len(k) == 2 and all(
                el[j] == 'C' and len(vec[j]) == 3 and np.linalg.norm(C[i] - C[j]) < 1.37 for j in k):
            el[i] = 'N'
    centro = (C.max(0) + C.min(0)) / 2
    radio = np.linalg.norm(C - centro, axis=1).max()
    Cn = (C - centro) / radio
    datos = {'atomos': [[el[i], *np.round(Cn[i], 4).tolist()] for i in range(len(C))],
             'enlaces': sorted(enlaces), 'escala': round(float(1 / radio), 5)}
    guardar(salida, 'b12', datos, f'Molécula de vitamina B12: {len(C)} átomos y {len(enlaces)} enlaces')
    print('b12', len(C), 'atomos', len(enlaces), 'enlaces', collections.Counter(el))

if __name__ == '__main__':
    entrada, salida = sys.argv[1], sys.argv[2]
    buscar = lambda t: glob.glob(f'{entrada}/*{t}*.obj')[0]
    vitamina(buscar('b12'), salida)
    proteina(buscar('vicilina_intento'), 'vicilina', salida)
    proteina(buscar('convicilin'), 'convicilina', salida)
    proteina(buscar('prolegumin'), 'prolegumina', salida)
