UCP.addDomain({
  id: 'scene',
  order: 4,
  title: 'Escena y entorno',
  titleEn: 'Programming for scene and environment design',
  description: 'Audio, instanciación, destrucción y gestión de GameObjects, y pathfinding con el sistema de navegación de Unity.',
  objectives: [
    'Determinar los scripts adecuados para implementar assets de audio.',
    'Identificar métodos para instanciar, destruir y gestionar GameObjects (pooling, Addressables).',
    'Determinar los scripts para el pathfinding con el sistema de navegación (NavMesh) de Unity.'
  ],
  tips: [
    '`PlayOneShot` permite solapar sonidos en un mismo `AudioSource`; `Play` reinicia el clip asignado.',
    'Si destruyes el objeto que tiene el `AudioSource`, el sonido se corta. Usa `AudioSource.PlayClipAtPoint` o un pool de fuentes de audio.',
    '`Destroy` no es inmediato: el objeto se destruye al final del frame actual. Y el `==` de Unity está sobrecargado, así que **no uses `?.` ni `??`** con objetos de Unity.',
    'Conoce `UnityEngine.Pool.ObjectPool<T>`: `Get()`, `Release(obj)` y los callbacks `createFunc`, `actionOnGet`, `actionOnRelease` y `actionOnDestroy`.',
    'Para saber si un agente llegó: `!agent.pathPending && agent.remainingDistance <= agent.stoppingDistance`.',
    'Obstáculos que se mueven o se abren y cierran: `NavMeshObstacle` con **Carve**. Saltos entre zonas: `NavMeshLink`. NavMesh en runtime: `NavMeshSurface.BuildNavMesh()`.',
    'Para teletransportar un agente usa `agent.Warp(pos)`, no `transform.position`.',
    'Desactivar el GameObject **detiene** sus corrutinas; desactivar solo el componente (`enabled = false`) **no** las detiene.'
  ],
  questions: [
    {
      id: 'scn-01',
      topic: 'Audio',
      q: 'Un arma dispara muy rápido. Con `audioSource.Play()`, cada disparo corta el sonido del anterior. ¿Qué deberías usar?',
      options: [
        '`audioSource.PlayOneShot(shotClip)`',
        '`audioSource.PlayDelayed(0.1f)`',
        '`audioSource.loop = true`',
        'Un `AudioListener` por disparo'
      ],
      answer: [0],
      explanation: '`PlayOneShot` reproduce el clip sin interrumpir lo que ya suena en esa fuente, así que los disparos se solapan. `Play` reinicia el `clip` asignado. Solo debe haber **un** `AudioListener` activo en la escena (normalmente en la cámara).'
    },
    {
      id: 'scn-02',
      topic: 'Audio',
      q: 'El sonido de una cascada se oye con el mismo volumen en toda la escena. Quieres que dependa de la distancia. ¿Qué ajustas en su `AudioSource`?',
      options: [
        '**Spatial Blend** en 1 (3D).',
        '**Priority** en 0, para que tenga preferencia sobre los demás sonidos.',
        '**Doppler Level** alto, para que cambie según la velocidad del jugador.',
        'Añadir un `AudioListener` a la cascada para que mida la distancia.'
      ],
      answer: [0],
      explanation: 'Con Spatial Blend en 0 el sonido es 2D (se oye igual en todas partes). En 1 es totalmente 3D: se atenúa con la distancia al `AudioListener` según el rolloff, y se panea según la dirección.'
    },
    {
      id: 'scn-03',
      topic: 'Audio',
      q: 'La explosión no se oye nunca. ¿Por qué, y cómo lo solucionas?',
      code: 'void OnCollisionEnter(Collision c)\n{\n    audioSource.PlayOneShot(explosionClip);\n    Destroy(gameObject);\n}',
      options: [
        'El `AudioSource` se destruye con el objeto; usa `AudioSource.PlayClipAtPoint`.',
        '`PlayOneShot` no se puede llamar desde métodos de física como `OnCollisionEnter`.',
        'Hay que llamar a `Destroy` antes que a `PlayOneShot` para liberar el canal de audio.',
        'El clip debe tener Load Type en Streaming para reproducirse al instante.'
      ],
      answer: [0],
      explanation: 'Al destruir el GameObject se destruye su `AudioSource` y el sonido se corta. `PlayClipAtPoint` crea un objeto temporal con su propia fuente, que se destruye al terminar el clip. En proyectos grandes es más eficiente un pool de AudioSources.'
    },
    {
      id: 'scn-04',
      topic: 'Ciclo de vida de objetos',
      q: '¿Qué imprime este código, ejecutado dentro del mismo frame?',
      code: 'Destroy(enemy);\nDebug.Log(enemy == null);',
      options: [
        '`True`: `Destroy` libera el objeto inmediatamente.',
        '`False`: se destruye al final del frame.',
        'Lanza `MissingReferenceException` al acceder a `enemy`.',
        '`True`, porque el `==` sobrecargado detecta que está marcado para destruirse.'
      ],
      answer: [1],
      explanation: '`Destroy` marca el objeto para destruirlo después del bucle de Update del frame actual (y antes de renderizar). Hasta entonces sigue existiendo. `DestroyImmediate` es inmediato, pero solo se recomienda en código de Editor.'
    },
    {
      id: 'scn-05',
      topic: 'Ciclo de vida de objetos',
      q: '¿Por qué **no** se recomienda usar `target?.TakeDamage()` o `target ?? fallback` cuando `target` deriva de `UnityEngine.Object`?',
      options: [
        'No usan el `==` sobrecargado de Unity, así que un objeto destruido pasaría la comprobación.',
        'Esos operadores no existen en la versión de C# que usa Unity.',
        'Son mucho más lentos que un `if (target != null)` cuando se compila con IL2CPP.',
        'Provocan boxing del objeto y generan basura en cada llamada.'
      ],
      answer: [0],
      explanation: 'Unity sobrecarga `==` para que un objeto destruido (cuyo objeto nativo ya no existe) se compare como `null`. Los operadores `?.` y `??` comprueban la referencia de C# directamente y no usan esa sobrecarga. Usa `if (target != null)` o `if (target)`.'
    },
    {
      id: 'scn-06',
      topic: 'Object pooling',
      q: 'Usas este pool para las balas. Cuando una bala impacta, ¿qué deberías llamar en lugar de `Destroy`?',
      code: 'pool = new ObjectPool<Bullet>(\n    createFunc: () => Instantiate(prefab),\n    actionOnGet: b => b.gameObject.SetActive(true),\n    actionOnRelease: b => b.gameObject.SetActive(false),\n    actionOnDestroy: b => Destroy(b.gameObject),\n    collectionCheck: true,\n    defaultCapacity: 20,\n    maxSize: 100);',
      options: ['`pool.Get()`', '`pool.Release(bullet)`', '`pool.Clear()`', 'Solo `bullet.gameObject.SetActive(false)`'],
      answer: [1],
      explanation: '`Release` devuelve el objeto al pool y ejecuta `actionOnRelease` (aquí lo desactiva). Si el pool ya tiene `maxSize` objetos, se llama a `actionOnDestroy`. Con `collectionCheck: true`, liberar dos veces el mismo objeto lanza una excepción. Desactivarlo sin más no lo devuelve al pool.'
    },
    {
      id: 'scn-07',
      topic: 'Object pooling',
      q: '¿Cuáles son las **dos** principales ventajas del object pooling para objetos que se crean y destruyen con frecuencia? (Elige 2)',
      options: [
        'Reduce los picos del Garbage Collector y las asignaciones de memoria.',
        'Evita el coste repetido de `Instantiate` y `Destroy`.',
        'Reduce automáticamente el número de draw calls.',
        'Libera la memoria de los objetos que no se usan.'
      ],
      answer: [0, 1],
      explanation: 'Reutilizar objetos evita instanciar y destruir constantemente, que es costoso y genera basura. A cambio, el pool **mantiene** los objetos en memoria. No influye en los draw calls.'
    },
    {
      id: 'scn-08',
      topic: 'Instanciación',
      q: 'Quieres instanciar un prefab como hijo de un contenedor, en una posición y rotación concretas del mundo. ¿Qué sobrecarga usas?',
      options: [
        '`Instantiate(prefab, position, rotation, parent)`',
        '`Instantiate(prefab, parent)` y luego nada más.',
        '`Instantiate(prefab).transform.parent = position;`',
        '`new GameObject(prefab, parent)`'
      ],
      answer: [0],
      explanation: 'La sobrecarga con posición, rotación y padre coloca el objeto en esas coordenadas del mundo y lo hace hijo de `parent` en un solo paso, lo que es más eficiente que cambiar el padre después. `Instantiate(prefab, parent)` usa la posición del prefab relativa al padre.'
    },
    {
      id: 'scn-09',
      topic: 'Navegación',
      q: '¿Cuál es la forma más fiable de saber si un `NavMeshAgent` ha llegado a su destino?',
      options: [
        '`agent.velocity.sqrMagnitude < 0.01f`',
        '`Vector3.Distance(transform.position, agent.destination) == 0f`',
        '`!agent.pathPending && agent.remainingDistance <= agent.stoppingDistance`',
        '`agent.isStopped && !agent.hasPath`'
      ],
      answer: [2],
      explanation: 'El path se calcula de forma asíncrona: mientras `pathPending` es true, `remainingDistance` no es fiable. Comparar posiciones exactas de floats casi nunca funciona, y `isStopped` indica si lo has detenido tú, no si llegó.'
    },
    {
      id: 'scn-10',
      topic: 'Navegación',
      q: 'Una puerta se abre y se cierra durante el juego. Cuando está cerrada, los agentes deben buscar otro camino. ¿Qué usas?',
      options: [
        'Volver a hacer el bake de la NavMesh cada vez que cambia la puerta.',
        'Un `NavMeshObstacle` en la puerta con **Carve** activado.',
        'Solo un `BoxCollider` en la puerta.',
        'Un `NavMeshLink` en la puerta.'
      ],
      answer: [1],
      explanation: 'Con Carve, el obstáculo "recorta" un agujero en la NavMesh mientras está activo y los agentes recalculan su ruta. Sin Carve, los agentes solo lo esquivan localmente, sin cambiar de ruta. Los colliders no afectan a la NavMesh en runtime.'
    },
    {
      id: 'scn-11',
      topic: 'Navegación',
      q: 'Los enemigos deben poder saltar entre dos plataformas separadas por un hueco. ¿Qué componente conecta esas dos zonas de la NavMesh?',
      options: ['`NavMeshObstacle`', '`NavMeshLink` (o un Off-Mesh Link)', '`NavMeshModifier` con área Not Walkable', 'Un `Rigidbody` en el agente'],
      answer: [1],
      explanation: 'Un NavMesh Link crea una conexión transitable entre dos puntos que no están unidos en la malla, como un hueco, un salto o una escalera. Puedes detectar cuándo el agente lo cruza con `agent.isOnOffMeshLink` para animar el salto.'
    },
    {
      id: 'scn-12',
      topic: 'Navegación',
      q: 'El nivel se genera de forma procedural en tiempo de ejecución. ¿Cómo obtienes una NavMesh para él?',
      options: [
        'No es posible: la NavMesh solo se puede generar en el Editor antes de la build.',
        'Con `NavMeshSurface.BuildNavMesh()` (paquete AI Navigation).',
        'Llamando a `NavMesh.CalculatePath` en cada agente para que genere la malla.',
        'Activando Carve en los `NavMeshObstacle` de todo el nivel generado.'
      ],
      answer: [1],
      explanation: '`NavMeshSurface` permite hacer el bake en runtime (y `UpdateNavMesh` para actualizarlo de forma asíncrona). `CalculatePath` calcula una ruta sobre una NavMesh que ya existe, pero no la crea.'
    },
    {
      id: 'scn-13',
      topic: 'Navegación',
      q: 'Quieres que un enemigo aparezca en un punto aleatorio y asegurarte de que está sobre la NavMesh. ¿Qué API usas?',
      options: [
        '`NavMesh.SamplePosition(randomPoint, out NavMeshHit hit, maxDistance, NavMesh.AllAreas)`',
        '`Physics.Raycast(randomPoint, Vector3.down)`',
        '`agent.SetDestination(randomPoint)`',
        '`NavMesh.Raycast(randomPoint, randomPoint, out hit, 0)`'
      ],
      answer: [0],
      explanation: '`SamplePosition` busca el punto más cercano de la NavMesh dentro de un radio y devuelve `true` si lo encuentra (en `hit.position`). Un raycast físico solo detecta colliders, no la NavMesh.'
    },
    {
      id: 'scn-14',
      topic: 'Navegación',
      q: 'Los agentes deben evitar un pantano si hay otro camino, pero cruzarlo si es la única opción. ¿Cómo lo configuras?',
      options: [
        'Marcar el pantano como Not Walkable.',
        'Crear un **área** de navegación "Pantano" con un **coste** mayor y asignarla al pantano.',
        'Poner un `NavMeshObstacle` con Carve en el pantano.',
        'Bajar la `speed` del agente cuando pisa el pantano.'
      ],
      answer: [1],
      explanation: 'El pathfinding (A*) minimiza el coste total del camino. Un área con más coste hace que el agente prefiera otras rutas sin que quede prohibida. Not Walkable y Carve la bloquearían por completo. Con `agent.SetAreaCost` puedes cambiar el coste por agente.'
    },
    {
      id: 'scn-15',
      topic: 'Navegación',
      q: 'Al teletransportar un enemigo con `NavMeshAgent` usando `transform.position = spawnPoint`, se comporta de forma extraña o vuelve atrás. ¿Qué deberías usar?',
      options: ['`agent.Warp(spawnPoint)`', '`agent.Move(spawnPoint)`', '`agent.destination = spawnPoint`', '`rigidbody.MovePosition(spawnPoint)`'],
      answer: [0],
      explanation: 'El agente sincroniza su posición interna con la NavMesh. `Warp` lo coloca en la nueva posición y actualiza su estado. `Move` aplica un desplazamiento relativo, y `destination` lo haría caminar hasta allí.'
    },
    {
      id: 'scn-16',
      topic: 'Ciclo de vida de objetos',
      q: 'Un spawner usa `StartCoroutine(SpawnWaves())` en `Start`. Tras desactivar el GameObject (`SetActive(false)`) y volver a activarlo, las oleadas no continúan. ¿Por qué?',
      options: [
        'Al desactivar el GameObject, sus corrutinas se detienen y no se reanudan solas. Reinícialas en `OnEnable`.',
        'Las corrutinas solo duran 60 segundos.',
        '`WaitForSeconds` no funciona en objetos reactivados.',
        'Hay que usar `InvokeRepeating`, porque las corrutinas no se pueden pausar.'
      ],
      answer: [0],
      explanation: 'Las corrutinas pertenecen al MonoBehaviour que las inició y se detienen cuando se desactiva o destruye su GameObject. `Start` solo se ejecuta una vez, así que al reactivarlo nadie las vuelve a lanzar. Ojo: poner `enabled = false` en el componente **no** detiene las corrutinas.'
    },
    {
      id: 'scn-17',
      topic: 'Gestión de assets',
      q: 'Cargas prefabs con `Addressables.LoadAssetAsync<GameObject>(key)`. Tras varias horas de juego, la memoria no deja de crecer. ¿Qué falta?',
      options: [
        'Liberar con `Addressables.Release(handle)` cuando ya no se necesitan (o `ReleaseInstance` si usaste `InstantiateAsync`).',
        'Llamar a `Resources.UnloadUnusedAssets()` en cada frame.',
        'Llamar a `GC.Collect()` después de cada carga.',
        'Nada: Addressables libera la memoria automáticamente al cambiar de escena.'
      ],
      answer: [0],
      explanation: 'Addressables usa recuento de referencias: cada carga incrementa el contador, y el asset (y su bundle) no se descarga hasta que se libera tantas veces como se cargó. Olvidar `Release` es la causa más común de fugas con Addressables.'
    },
    {
      id: 'scn-18',
      topic: 'Gestión de assets',
      q: '¿Por qué se desaconseja usar la carpeta `Resources` para grandes cantidades de assets?',
      options: [
        'Todo su contenido se incluye en la build y aumenta el tiempo de arranque y la memoria.',
        '`Resources.Load` solo funciona en el Editor y falla en las builds.',
        'Los assets de `Resources` no se pueden cargar de forma asíncrona.',
        'Unity no comprime las texturas que están dentro de `Resources`.'
      ],
      answer: [0],
      explanation: 'Unity incluye todos los assets de `Resources` en la build y construye un índice al arrancar. Además, es difícil gestionar la memoria con precisión. Las alternativas recomendadas son las referencias directas y Addressables.'
    },
    {
      id: 'scn-19',
      topic: 'Audio',
      q: 'Al sumergirse en el agua, todo el audio debe pasar de forma gradual a sonar filtrado (low-pass), y volver al salir. ¿Cuál es el enfoque más adecuado?',
      options: [
        'Crear dos **snapshots** en el AudioMixer (Normal y Bajo el agua) y llamar a `underwaterSnapshot.TransitionTo(0.5f)`.',
        'Cambiar el volumen de cada `AudioSource` en `Update`.',
        'Reemplazar todos los clips por versiones filtradas.',
        'Añadir un `AudioLowPassFilter` a cada `AudioSource` en tiempo real.'
      ],
      answer: [0],
      explanation: 'Los snapshots guardan el estado de todos los parámetros del mixer (incluidos los efectos de los grupos) y `TransitionTo` interpola entre ellos durante el tiempo indicado, sin tocar cada fuente por separado.'
    },
    {
      id: 'scn-20',
      topic: 'Ciclo de vida de objetos',
      q: 'En Unity 6, `FindObjectOfType<T>()` está obsoleto. Necesitas **cualquier** instancia de `GameManager` y no te importa cuál. ¿Qué alternativa es la más rápida?',
      options: [
        '`FindAnyObjectByType<GameManager>()`',
        '`FindFirstObjectByType<GameManager>()`',
        '`FindObjectsByType<GameManager>(FindObjectsSortMode.InstanceID)[0]`',
        '`GameObject.Find("GameManager")`'
      ],
      answer: [0],
      explanation: '`FindAnyObjectByType` devuelve cualquier instancia sin garantizar el orden, así que es la más rápida. `FindFirstObjectByType` garantiza la misma instancia que devolvía `FindObjectOfType`, pero es más lenta. Ordenar todas las instancias o buscar por nombre es aún peor. Lo ideal sigue siendo guardar la referencia y no buscarla en cada frame.'
    },
    {
      id: 'scn-21',
      topic: 'Audio',
      q: 'Estás configurando la importación de audio. ¿Qué **dos** combinaciones de clip y **Load Type** son las más adecuadas? (Elige 2)',
      options: [
        'Música de fondo de 4 minutos: **Streaming**.',
        'Disparo corto que suena muchas veces por segundo: **Decompress On Load**.',
        'Música de fondo de 4 minutos: **Decompress On Load**, para no gastar CPU al reproducirla.',
        'Disparo corto que suena muchas veces por segundo: **Streaming**, para ahorrar memoria.'
      ],
      answer: [0, 1],
      explanation: '**Decompress On Load** descomprime el clip al cargarlo: ocupa mucha memoria (PCM sin comprimir), pero reproducirlo no cuesta CPU, así que es ideal para sonidos cortos y frecuentes. Con una pista larga, en cambio, son decenas de MB. **Streaming** lee y decodifica el clip desde el disco mientras suena: casi no ocupa memoria, pero cada clip tiene un coste fijo (unos 200 KB) y gasta CPU y disco al reproducirse, así que conviene para música y ambientes largos, no para un disparo de 50 KB. **Compressed In Memory** es el término medio: guarda el clip comprimido y lo decodifica al reproducirlo.'
    },
    {
      id: 'scn-22',
      topic: 'Instanciación',
      q: '¿Qué hace este código?',
      code: '[SerializeField] Enemy enemyPrefab;\n\nvoid Spawn()\n{\n    Instantiate(enemyPrefab, spawnPoint.position, Quaternion.identity);\n    enemyPrefab.health = 50;\n}',
      options: [
        'Modifica el **prefab**, no el enemigo creado: el primero aparece con la vida original y los siguientes con 50. Hay que modificar la instancia que devuelve `Instantiate`.',
        'Funciona: `Instantiate` devuelve el mismo objeto que `enemyPrefab`, así que el enemigo creado tiene 50 de vida.',
        'No compila: `Instantiate` solo acepta un `GameObject`, no un componente como `Enemy`.',
        'Lanza una `MissingReferenceException`, porque un prefab no se puede modificar desde código.'
      ],
      answer: [0],
      explanation: '`Instantiate` crea una **copia** y la devuelve, pero `enemyPrefab` sigue apuntando al asset original. Si cambias el prefab, afectas a las copias que crees **después**, y en el Editor el cambio se queda en el asset al salir del Play Mode. Lo correcto es `Enemy e = Instantiate(enemyPrefab, ...); e.health = 50;`. Si declaras el prefab con el tipo del componente, `Instantiate` devuelve directamente ese componente de la copia, sin `GetComponent`.'
    },
    {
      id: 'scn-23',
      topic: 'Ciclo de vida de objetos',
      q: 'Al morir, el enemigo deja de moverse y de atacar, pero sigue visible en la escena y su collider bloquea el paso. ¿Cuál es el error?',
      code: 'public class Enemy : MonoBehaviour\n{\n    void Die()\n    {\n        PlayDeathEffect();\n        Destroy(this);\n    }\n}',
      options: [
        '`Destroy(this)` destruye solo el componente `Enemy`; para eliminar el objeto entero hay que usar `Destroy(gameObject)`.',
        '`Destroy` tarda un frame en aplicarse; hay que usar `DestroyImmediate(this)`.',
        'Antes de `Destroy`, hay que desactivar el `Collider` y el `Renderer` para que se pueda destruir el objeto.',
        'Falta el segundo parámetro de `Destroy`, el tiempo de espera: `Destroy(this, 0f)`.'
      ],
      answer: [0],
      explanation: '`Destroy` elimina el `Object` que le pasas. Con `this` quita el componente (por eso deja de moverse y de atacar) y deja el GameObject con su Renderer y su Collider. `Destroy(gameObject)` elimina el objeto con todos sus componentes y sus hijos, y `Destroy(gameObject, 2f)` lo retrasa, por ejemplo hasta que termine la animación de muerte. `DestroyImmediate` no se recomienda fuera del código de Editor.'
    },
    {
      id: 'scn-24',
      topic: 'Navegación',
      q: 'Antes de mandar a un aldeano a construir, quieres comprobar que **puede llegar** al sitio elegido, que podría estar en una isla sin conexión. ¿Qué haces?',
      options: [
        'Calcular la ruta con `NavMesh.CalculatePath(origen, destino, NavMesh.AllAreas, path)` y comprobar que `path.status == NavMeshPathStatus.PathComplete`.',
        'Llamar a `agent.SetDestination(destino)` y comprobar que devuelve `true`.',
        'Comprobar que `NavMesh.SamplePosition` encuentra un punto de la NavMesh cerca del destino.',
        'Comprobar que `agent.remainingDistance` no es `Mathf.Infinity` justo después de llamar a `SetDestination`.'
      ],
      answer: [0],
      explanation: 'Si el destino no es alcanzable, el agente no da error: calcula una ruta **parcial** hasta el punto más cercano y se queda ahí. `CalculatePath` calcula la ruta sin mover al agente, y su `status` indica si llega (`PathComplete`), si se queda a medias (`PathPartial`) o si no hay ruta (`PathInvalid`). `SetDestination` también devuelve `true` con una ruta parcial, `SamplePosition` solo dice que el punto está sobre la NavMesh (aunque sea en una isla) y `remainingDistance` no es fiable mientras `pathPending` sea `true`.'
    },
    {
      id: 'scn-25',
      topic: 'Object pooling',
      q: 'Los enemigos salen de un pool. Los que se reutilizan aparecen sin vida y mueren al primer golpe, aunque deberían aguantar varios. ¿Qué falta?',
      code: 'public class Enemy : MonoBehaviour\n{\n    public int maxHealth = 100;\n    public IObjectPool<Enemy> pool;\n    int health;\n\n    void Start() => health = maxHealth;\n\n    public void TakeDamage(int dmg)\n    {\n        health -= dmg;\n        if (health <= 0) pool.Release(this);\n    }\n}',
      options: [
        'Reiniciar la vida en `OnEnable` (o en `actionOnGet`), porque `Start` solo se ejecuta una vez en la vida del objeto.',
        'Llamar a `pool.Clear()` antes de cada `Get()` para que el pool cree enemigos nuevos.',
        'Usar `Destroy(gameObject)` en lugar de `pool.Release(this)`, porque un objeto liberado no se puede volver a usar.',
        'Hacer público `health` para que Unity lo serialice y restaure su valor al activar el objeto.'
      ],
      answer: [0],
      explanation: 'Un objeto del pool no se vuelve a crear: se desactiva, se vuelve a activar y conserva todos sus valores. `Awake` y `Start` solo se ejecutan una vez en la vida del objeto, pero `OnEnable` se ejecuta cada vez que se activa. Reinicia ahí (o en `actionOnGet`) la vida, los temporizadores, la velocidad y efectos como el `TrailRenderer` (`Clear()`). Vaciar el pool o destruir los objetos anula su ventaja, y la serialización no restaura valores en tiempo de ejecución.'
    }
  ]
});
