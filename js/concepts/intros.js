/*
 * Demostración automática de los conceptos que solo se mueven cuando alguien los toca.
 * UCP.mountDemo ejecuta los pasos en orden al ver la demo, y los corta en cuanto la persona usa un control.
 *
 * Cada paso actúa sobre un control de la demo, por orden de aparición (desde 0):
 *   { b: n }            pulsa el botón n (cuentan también las opciones de los selectores)
 *   { s: n, to: v }     mueve el slider n hasta v
 *   { t: n }            cambia la casilla n
 *   { tap: (w, h) => [x, y] } / { hold: ... }   toca o mantiene pulsado un punto del canvas
 *   wait: segundos hasta el paso siguiente (1.8 por defecto)
 */
(function () {
  'use strict';

  const fire = (w) => { const a = w < 560 ? w : 330; return [a * 0.17, 34 + Math.min(40, (a - 40) / 7)]; };

  UCP.demoIntros = {
    // Materiales: instancia, property block en otro enemigo y cambio del material compartido
    'materiales': [{ b: 0 }, { tap: (w) => [30 + (w - 60) / 4, 56], wait: 1 }, { b: 2 }, { b: 1 }],
    // Sin Enable() no llega nada; con Enable(), started/performed al pulsar y canceled al soltar
    'input-actions': [{ hold: fire, wait: 1.2 }, { b: 1 }, { hold: fire, wait: 1.4 }],
    'rigidbody-unity6': [{ b: 0, wait: 2.4 }, { b: 2, wait: 2.4 }, { b: 1 }],
    'quaternions': [{ b: 3 }, { b: 1 }, { b: 3, wait: 2.2 }, { b: 2 }, { b: 3, wait: 2.2 }],
    // "_Color" no existe en URP Lit; "_BaseColor" sí
    'propiedades-shader': [{ b: 7, wait: 2.2 }, { b: 3, wait: 1.2 }, { b: 7 }],
    'texturas-memoria': [{ b: 3 }, { b: 5 }, { b: 11, wait: 2.4 }],
    'rutas-guardado': [{ b: 12, wait: 2.4 }, { b: 14, wait: 2.4 }, { b: 13 }],
    'canvas-scaler-anchors': [{ b: 0 }, { b: 4 }, { b: 8 }, { b: 1 }],
    'canvas-group': [{ b: 3, wait: 2.2 }, { b: 4, wait: 2.2 }, { b: 3 }],
    'eventsystem': [{ b: 1, wait: 1.2 }, { b: 4, wait: 1.2 }, { b: 6 }, { b: 8 }, { b: 9 }],
    'scriptable-objects': [{ s: 0, to: 35, wait: 2 }, { b: 4 }],
    'eventos-suscripcion': [{ b: 3, wait: 2.2 }, { b: 4, wait: 2.2 }, { b: 3 }],
    'json-raiz': [{ b: 3, wait: 2.4 }, { b: 2, wait: 1.2 }, { b: 3, wait: 2.4 }, { b: 4 }],
    'escenas-aditivas': [{ b: 2, wait: 2.6 }, { b: 3 }],
    'xp-niveles': [{ b: 3, wait: 3 }, { b: 1, wait: 1.2 }, { b: 3, wait: 3 }],
    'playerprefs-ajustes': [{ b: 0, wait: 2.2 }, { b: 1 }, { b: 2, wait: 2.2 }, { b: 0 }],
    'instantiate-copia': [{ b: 2, wait: 2.2 }, { b: 2, wait: 2.6 }, { b: 1, wait: 1.2 }, { b: 2 }],
    'pool-reinicio': [{ b: 2 }, { b: 3 }, { b: 3 }, { b: 2 }],
    'namespaces': [{ t: 0, wait: 2.4 }, { b: 1 }, { b: 3 }],
    // Estas se mueven un instante al abrirse, pero lo importante ocurre al usarlas
    'closures': [{ b: 3, wait: 2.4 }, { b: 1, wait: 1.2 }, { b: 2, wait: 3 }, { b: 3 }],
    'feature-branches': [{ b: 2 }, { b: 3 }, { b: 4 }, { b: 5, wait: 2.6 }, { b: 6 }, { b: 7 }],
    'componentes-srp': [{ b: 3, wait: 2.4 }, { t: 0 }],
    'quality-settings': [{ b: 0, wait: 2.2 }, { b: 1, wait: 2.2 }, { b: 2 }]
  };
})();
