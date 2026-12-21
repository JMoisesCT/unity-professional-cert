UCP.addTranslation('en', {
  domain: {
    id: 'systems',
    title: 'Developing application systems',
    description: 'Menus and interface flow, UI navigation, application settings, customization, player progression and data persistence.',
    objectives: [
      'Interpret scripts for interface flow: menus, UI navigation and application settings.',
      'Program user-controlled customization options.',
      'Implement user progression (experience, levels, achievements).',
      'Create and manage UI elements (uGUI and UI Toolkit).',
      'Implement data persistence (PlayerPrefs, JSON, files).'
    ],
    tips: [
      '`PlayerPrefs` only stores `int`, `float` and `string`. Use it for settings, not for save games or sensitive data.',
      '`JsonUtility` serializes **public** or `[SerializeField]` fields of `[Serializable]` classes. It does **not** serialize properties, dictionaries or top-level generic types.',
      'Store save files in `Application.persistentDataPath`. `dataPath` and `streamingAssetsPath` can be read-only in a build.',
      'Pausing with `Time.timeScale = 0`: `Update` keeps running, `FixedUpdate` stops running and `WaitForSeconds` freezes. For the pause UI, use **unscaled** time.',
      'With `allowSceneActivation = false`, `AsyncOperation.progress` stops at **0.9**.',
      'Lambdas inside a `for` loop: copy the index to a local variable before capturing it.',
      'AudioMixer volume: convert the slider value with `Mathf.Log10(value) * 20`, and remember to **expose** the parameter.',
      'Gamepad navigation: when opening a menu, select the first button with `EventSystem.current.SetSelectedGameObject(...)`.'
    ]
  },
  questions: {
    'sys-01': {
      topic: 'Persistence',
      q: 'Which data type can **NOT** be saved directly with `PlayerPrefs`?',
      options: ['`int`', '`float`', '`string`', '`bool`'],
      explanation: '`PlayerPrefs` only has `SetInt/GetInt`, `SetFloat/GetFloat` and `SetString/GetString`. A bool is usually stored as an int (0/1). In addition, PlayerPrefs is not secure (on Windows it is stored in the registry) and is not suitable for complex data.'
    },
    'sys-02': {
      topic: 'Persistence',
      q: 'Which data will appear in the generated JSON?',
      options: [
        '`level`, `inventory` and `Health`.',
        'Only `level`.',
        '`level` and `Health`.',
        'Nothing: `JsonUtility` throws an exception because of the dictionary.'
      ],
      explanation: '`JsonUtility` follows the same rules as the Unity serializer: it does not serialize `Dictionary` (it is ignored without an error) or properties. For the dictionary, you can use two lists, a list of serializable pairs, or a library such as Newtonsoft Json.'
    },
    'sys-03': {
      topic: 'Persistence',
      q: 'Which path should you use to store the save file on all platforms (including mobile)?',
      options: [
        '`Application.dataPath`',
        '`Application.streamingAssetsPath`',
        '`Application.persistentDataPath`',
        '`Application.temporaryCachePath`'
      ],
      explanation: '`persistentDataPath` points to a writable folder that is kept between sessions and updates. `dataPath` and `streamingAssetsPath` can be read-only (on Android, StreamingAssets is inside the APK), and the operating system can clear `temporaryCachePath`.'
    },
    'sys-04': {
      topic: 'Pause and time',
      q: 'You pause the game with `Time.timeScale = 0f`. Which **two** statements are correct? (Choose 2)',
      options: [
        '`Update` is still called every frame.',
        '`FixedUpdate` stops running.',
        'Coroutines using `WaitForSeconds` keep advancing normally.',
        '`Time.unscaledDeltaTime` also becomes 0.'
      ],
      explanation: 'With a timeScale of 0, `Time.deltaTime` is 0 but `Update` keeps running (which is why you can read input for the pause menu). Physics (`FixedUpdate`) stops. `WaitForSeconds` uses scaled time and freezes; `WaitForSecondsRealtime` and `unscaledDeltaTime` are not affected.'
    },
    'sys-05': {
      topic: 'Pause and time',
      q: 'The pause menu has animations driven by an `Animator`, but they do not move when `Time.timeScale = 0`. What is the most direct solution?',
      options: [
        'Set the Animator **Update Mode** to `Unscaled Time`.',
        'Set `Time.timeScale = 0.0001f` instead of 0.',
        'Call `animator.Update(Time.deltaTime)` manually.',
        'Move the animations to `FixedUpdate`.'
      ],
      explanation: 'With Update Mode set to `Unscaled Time`, the Animator advances using real time and ignores timeScale. Calling `animator.Update(Time.deltaTime)` does not work because `deltaTime` is 0. For UI coroutines or tweens, use `unscaledDeltaTime` or `WaitForSecondsRealtime`.'
    },
    'sys-06': {
      topic: 'Scenes',
      q: 'This loading screen never finishes. Why?',
      options: [
        'With `allowSceneActivation = false`, `progress` stays at 0.9.',
        '`LoadSceneAsync` cannot be awaited inside a coroutine with `yield return null`.',
        '`yield return op;` is missing before the loop to start loading.',
        'The scene must be loaded in Additive mode for `progress` to reach 1.'
      ],
      explanation: 'Loading reaches 0.9 and then waits for the scene to be activated (the last 10% is activation). The correct condition is `while (op.progress < 0.9f)`, and to display the percentage you can use `Mathf.Clamp01(op.progress / 0.9f)`.'
    },
    'sys-07': {
      topic: 'Scenes',
      q: 'When you return to the main menu, which has its own `GameManager` in the scene, you end up with **two** GameManagers. How do you fix it?',
      options: [
        'In `Awake`, if another `Instance` already exists, destroy this object and `return`.',
        'Move the `Awake` code to `Start` so that it runs after the scene loads.',
        'Call `DontDestroyOnLoad` in `OnDestroy` instead of in `Awake`.',
        'Assign `Instance = this` in `OnEnable` instead of in `Awake`.'
      ],
      explanation: 'This is the persistent Singleton pattern: the first instance survives with `DontDestroyOnLoad` and any later ones destroy themselves in `Awake`. Moving the code to `Start` or `OnEnable` does not prevent the duplicate: the second object still exists and also overwrites `Instance`.'
    },
    'sys-08': {
      topic: 'UI',
      q: 'With this code, every button loads the same level (index `buttons.Length`, which does not exist). Why?',
      options: [
        'The lambda captures the variable `i`, not its value; it must be copied to a local variable.',
        '`AddListener` does not accept lambdas with parameters, so it ignores the value of `i`.',
        'The listeners accumulate; `RemoveAllListeners` must be called before the loop.',
        'All the buttons share the same `onClick` because they are instances of the same prefab.'
      ],
      explanation: 'In C#, a `for` loop variable is a single variable for the whole loop, so all the lambdas share it. Copying it to a local variable inside the loop body creates a new variable on each iteration. (With `foreach`, since C# 5 each iteration has its own variable.)'
    },
    'sys-09': {
      topic: 'UI',
      q: 'The UI must look proportional on phones and monitors with different resolutions. Which **Canvas Scaler** setting is most commonly used?',
      options: ['Constant Pixel Size', 'Scale With Screen Size (with a Reference Resolution)', 'Constant Physical Size', 'Change the Canvas to World Space'],
      explanation: '**Scale With Screen Size** scales the UI relative to a reference resolution, and **Match** lets you choose whether it adapts to the width, the height or a blend of both. Combine it with properly configured anchors.'
    },
    'sys-10': {
      topic: 'UI',
      q: 'A pause button must always stay in the top-right corner, at any resolution or aspect ratio. What do you configure on its `RectTransform`?',
      options: [
        'The **anchors** (and pivot) set to the top-right corner.',
        'Its pixel position, calculated in `Update`.',
        'A `LayoutGroup` on the Canvas.',
        'The Canvas set to Screen Space - Camera.'
      ],
      explanation: 'Anchors define which point of the parent the element is positioned relative to. Anchored to the top right, it keeps the same distance from that corner even when the screen size changes.'
    },
    'sys-11': {
      topic: 'UI',
      q: 'In a new scene, you create a Canvas with buttons from code, but the buttons do not respond to clicks or taps. Which component is almost always missing?',
      options: ['An `EventSystem` (with its Input Module)', 'A `Rigidbody2D` on each button', 'An `AudioListener`', 'A `CanvasRenderer` on the Canvas'],
      explanation: 'The `EventSystem` and its Input Module (`StandaloneInputModule` or `InputSystemUIInputModule`) receive input and send it to the UI through the Canvas `GraphicRaycaster`. When you create a Canvas from the menu, Unity adds the EventSystem automatically, but not when you do it from code.'
    },
    'sys-12': {
      topic: 'UI',
      q: 'You want to hide a panel with a fade and, while it is invisible, have it **not block clicks** to what is behind it. What do you use?',
      options: [
        'A `CanvasGroup`, animating `alpha` and disabling `blocksRaycasts`.',
        '`gameObject.SetActive(false)` when the fade starts, so it stops blocking clicks.',
        'Animate the alpha of the panel `Image` color down to 0.',
        'Move the panel to another Canvas with a lower `sortingOrder` during the fade.'
      ],
      explanation: '`CanvasGroup` controls the transparency and interaction of a whole group of elements. Lowering the alpha of an `Image` makes it invisible, but it still blocks raycasts. `SetActive(false)` hides it instantly, without a fade.'
    },
    'sys-13': {
      topic: 'Settings',
      q: 'A volume slider ranges from 0.0001 to 1. Which expression converts its value to decibels for `AudioMixer.SetFloat`?',
      options: [
        '`sliderValue * 80f - 80f`',
        '`Mathf.Log10(sliderValue) * 20f`',
        '`sliderValue`',
        '`Mathf.Pow(10f, sliderValue)`'
      ],
      explanation: 'The AudioMixer works in decibels (normally from -80 dB to 0 dB), and the ear perceives volume logarithmically. `Log10(v) * 20` converts 1 to 0 dB and 0.0001 to -80 dB. The minimum is 0.0001 because `Log10(0)` is negative infinity.'
    },
    'sys-14': {
      topic: 'Settings',
      q: '`mixer.SetFloat("MusicVolume", -10f)` returns `false` and the volume does not change. What is the most likely cause?',
      options: [
        'The parameter is not **exposed** (Expose to script) or the name does not match.',
        'You must call `mixer.Apply()` after `SetFloat` to apply the change.',
        'The AudioMixer only accepts values between 0 and 1, not negative decibels.',
        '`SetFloat` only works if the AudioMixer is assigned to an `AudioListener`.'
      ],
      explanation: 'To control a mixer property from code, right-click it > **Expose to script** and rename it in the Exposed Parameters list. `SetFloat` returns `false` if it cannot find the parameter.'
    },
    'sys-15': {
      topic: 'UI',
      q: 'When the pause menu is opened while playing with a gamepad, no button appears selected and navigation does not work. What should you do when opening the menu?',
      options: [
        '`EventSystem.current.SetSelectedGameObject(firstButton);`',
        '`firstButton.onClick.Invoke();`',
        '`Cursor.lockState = CursorLockMode.None;`',
        'Enable **Raycast Target** on all the buttons.'
      ],
      explanation: 'Gamepad or keyboard navigation needs a selected element as a starting point. Assigning it when the menu opens (and configuring the **Navigation** of the Selectables) lets the player move with the stick. `Invoke` would click the button.'
    },
    'sys-16': {
      topic: 'Settings',
      q: 'In the options menu, you want a "Graphics Quality" selector that switches between the Low, Medium and High presets defined in Project Settings. Which API do you use?',
      options: [
        '`Screen.SetResolution`',
        '`QualitySettings.SetQualityLevel(index, true)`',
        '`Application.targetFrameRate`',
        '`GraphicsSettings.defaultRenderPipeline = null`'
      ],
      explanation: '`QualitySettings.SetQualityLevel` applies one of the levels from Project Settings > Quality. The second parameter (`applyExpensiveChanges`) also applies expensive changes, such as anti-aliasing. Save the choice in `PlayerPrefs` so it is remembered.'
    },
    'sys-17': {
      topic: 'Progression',
      q: 'You have 100 weapon types with fixed data (damage, icon, price) used by many objects and systems. What is the most appropriate approach in Unity?',
      options: [
        'One `ScriptableObject` per weapon type, referenced by the objects that use it.',
        'One prefab per weapon with the data copied into each instance.',
        'A giant `switch` in the player script.',
        'Store them in `PlayerPrefs` at startup.'
      ],
      explanation: 'ScriptableObjects are data assets: every reference points to the same instance (without duplicating memory) and designers can edit them in the Inspector. Note: in a build, changes made at runtime are **not saved** between sessions, so they cannot be used as a save system.'
    },
    'sys-18': {
      topic: 'Progression',
      q: 'The UI must update when the player levels up, but the progression system **must not know about** the UI. Which design is most appropriate?',
      options: [
        'The UI subscribes to `OnLevelUp` in `OnEnable` and unsubscribes in `OnDisable`.',
        '`PlayerProgression` finds the UI text with `GameObject.Find` and updates it.',
        'The UI checks the level in every `Update`.',
        'Make all the UI variables public.'
      ],
      explanation: 'With events, the sender does not know who is listening (loose coupling). Unsubscribing in `OnDisable` prevents calls to destroyed objects and memory leaks. Checking in every `Update` wastes CPU, and `Find` is slow and fragile.'
    },
    'sys-19': {
      topic: 'UI',
      q: 'In **UI Toolkit**, how do you get a button defined in UXML with `name="play-button"` and add a listener to it?',
      options: [
        '`var btn = uiDocument.rootVisualElement.Q<Button>("play-button"); btn.clicked += OnPlay;`',
        '`var btn = GameObject.Find("play-button").GetComponent<Button>(); btn.onClick.AddListener(OnPlay);`',
        '`var btn = uiDocument.GetComponent<Button>(); btn.clicked += OnPlay;`',
        '`var btn = Resources.Load<Button>("play-button");`'
      ],
      explanation: 'In UI Toolkit, elements are `VisualElement` objects, not GameObjects. You find them with the `Q<T>(name)` query from the `rootVisualElement` of the `UIDocument`, and the UI Toolkit `Button` (`UnityEngine.UIElements.Button`) exposes the `clicked` event. `onClick.AddListener` belongs to uGUI.'
    },
    'sys-20': {
      topic: 'Persistence',
      q: 'You save the game to a file. Which code writes it correctly using `JsonUtility`?',
      options: [
        '`File.WriteAllText(Path.Combine(Application.persistentDataPath, "save.json"), JsonUtility.ToJson(data));`',
        '`PlayerPrefs.SetString(Application.dataPath, JsonUtility.ToJson(data));`',
        '`File.WriteAllText("C:/save.json", data.ToString());`',
        '`JsonUtility.Save(data, "save.json");`'
      ],
      explanation: 'The typical flow is to serialize with `JsonUtility.ToJson` and write with `System.IO.File` to `persistentDataPath` (using `Path.Combine` so it works on all platforms). To load: `File.Exists`, `File.ReadAllText` and `JsonUtility.FromJson<T>`. `JsonUtility.Save` does not exist.'
    },
    'sys-21': {
      topic: 'Persistence',
      q: 'You want to save the inventory, which is a `List<Item>`, but the file only contains `{}`. Why?',
      options: [
        '`JsonUtility` does not accept a list or an array as the root object: wrap it in a `[Serializable]` class with a `List<Item>` field.',
        'The fields of `Item` must be `{ get; set; }` properties for `JsonUtility` to find them.',
        'You must pass `true` as the second parameter (`prettyPrint`) so it includes the list elements.',
        '`JsonUtility` never serializes `List<T>`; you must turn the inventory into a `Dictionary`.'
      ],
      explanation: 'At the root, `JsonUtility` only serializes objects: `[Serializable]` classes or structs, MonoBehaviours or ScriptableObjects. If you pass it a bare list or array, it returns `{}` without an error. As a field, `List<T>` is serialized, so a wrapper class is enough: `class InventoryData { public List<Item> items; }`. `prettyPrint` only adds line breaks. Properties and `Dictionary` are never serialized.'
    },
    'sys-22': {
      topic: 'Scenes',
      q: 'The `Core` scene (camera, UI and managers) must always stay loaded, and levels are loaded and unloaded alongside it. How do you go from `Level1` to `Level2` without losing `Core`?',
      options: [
        '`SceneManager.LoadSceneAsync("Level2", LoadSceneMode.Additive)` and then `SceneManager.UnloadSceneAsync("Level1")`.',
        '`SceneManager.LoadSceneAsync("Level2")`, because `Core` is the active scene and is not unloaded.',
        '`SceneManager.LoadScene("Level2", LoadSceneMode.Single)` inside a coroutine.',
        '`SceneManager.SetActiveScene(SceneManager.GetSceneByName("Level2"))`, which loads the scene if it is not loaded.'
      ],
      explanation: 'The default mode, `Single`, closes **all** open scenes (including `Core`, even if it is the active scene) before opening the new one. With `Additive`, the new scene is added to the ones already open, and `UnloadSceneAsync` unloads only the one you no longer need. `SetActiveScene` loads nothing: it only changes the active scene (new objects are created in it and lighting is taken from it), and the scene must already be loaded.'
    },
    'sys-23': {
      topic: 'Progression',
      q: 'With this code, when the player completes a quest that gives a lot of experience, they only gain one level and lose the leftover experience. How do you fix it?',
      options: [
        'With a `while` loop that subtracts the cost of each level: `while (xp >= XpToNext(level)) { xp -= XpToNext(level); level++; ... }`.',
        'By changing `>=` to `>`, so the player does not level up too early.',
        'By moving the check to `Update`, so it repeats every frame.',
        'By storing `xp` as a `float` instead of an `int`, so no precision is lost.'
      ],
      explanation: 'With `if`, each call can only raise one level, and `xp = 0` throws away the leftover. With `while`, all the needed level-ups happen one after another, and subtracting the cost keeps the leftover for the next level. Checking in `Update` would add at most one more level on the next frame (and `xp = 0` would already have erased the leftover), while wasting CPU. Raise `OnLevelUp` inside the loop, once per level.'
    },
    'sys-24': {
      topic: 'Settings',
      q: 'The first time someone opens the game, the music is muted and the volume slider shows zero. Why?',
      options: [
        'If the key does not exist, `GetFloat` returns `0`; pass it a default value: `PlayerPrefs.GetFloat("MusicVolume", 1f)`.',
        '`PlayerPrefs` is not available in `Start`; you must read it in `Awake`.',
        'You need to call `PlayerPrefs.Load()` before reading the key.',
        'The slider needs `wholeNumbers` enabled to receive values from `PlayerPrefs`.'
      ],
      explanation: 'If the key does not exist yet, `GetFloat`, `GetInt` and `GetString` return `0`, `0` and `""`, unless you pass the default value as a second parameter. You can also check first with `PlayerPrefs.HasKey`. `PlayerPrefs.Load()` does not exist: Unity reads the preferences on startup, and you can use them in both `Awake` and `Start`.'
    },
    'sys-25': {
      topic: 'Settings',
      q: 'A player changes the graphics quality in the options menu and, a few minutes later, the game closes because of an error (a crash). When they open it again, the setting is gone. What is missing?',
      options: [
        'Calling `PlayerPrefs.Save()` when the options menu closes, because Unity only writes preferences to disk when the game quits normally.',
        'Saving the index with `PlayerPrefs.SetString`, because `SetInt` is not kept between sessions.',
        'Saving the setting in `Application.streamingAssetsPath` instead of `PlayerPrefs`.',
        'Calling `DontDestroyOnLoad` on the options menu so the value survives.'
      ],
      explanation: '`SetInt`, `SetFloat` and `SetString` change the preferences in memory. By default, Unity writes them to disk in `OnApplicationQuit`, which never runs if the game crashes or is closed abruptly. `PlayerPrefs.Save()` writes them right away. Call it at sensible moments, such as when the options menu closes, and not every frame, because writing to disk is slow. `streamingAssetsPath` can be read-only, and `DontDestroyOnLoad` has nothing to do with the disk.'
    }
  }
});
