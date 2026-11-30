/* ==========================================================================
   CONTENIDO DEL JUEGO
   --------------------------------------------------------------------------
   Este es el ÚNICO archivo que necesitas editar. Todo lo personal vive aquí:
   textos, preguntas, respuestas, recompensas y (si quieres) el mapa.

   Todo lo marcado con ✏️ o con [CORCHETES] es contenido de EJEMPLO:
   reemplázalo por lo tuyo.

   Consejos rápidos:
   - Los saltos de línea dentro de un texto se escriben con \n
   - Cuida las comas entre elementos y las comillas: si el juego no carga,
     abre la consola del navegador (F12) y busca el error en este archivo.
   - Para ver en qué casilla estás parado, abre el juego con ?debug=1 al
     final de la URL: arriba a la izquierda verás las coordenadas (x, y).
   ========================================================================== */

const GAME_CONTENT = {
  // ✏️ Su nombre: aparece en la pantalla de inicio.
  herName: "BRI",

  // ✏️ Título grande de la pantalla de inicio.
  title: "Nuestro primer año luego de cruzarnos",

  // ✏️ Mensaje corto bajo el título.
  introMessage:
    "Hace un año, una noche cualquiera se volvió la más importante, pues te conocí a ti.\n" +
    "En esta isla escondí los recuerdos de esa noche. ¿Me ayudas a encontrarlos?",

  // Mensaje cuando se agotan los 3 intentos (el progreso vuelve a cero).
  failMessage: "Casi... ¡vuelve a intentarlo desde el principio amor!",

  // Frases al azar cuando acierta o falla un intento (opcional).
  correctMessages: ["¡Exacto! ✨", "¡Lo recordabas!", "¡Sí, así fue!"],
  wrongMessages: ["Mmm… no exactamente", "Casi, piensa otra vez", "No fue así… ¡pero vas bien!"],

  // Aviso cuando aparece el puente de estrellas (al encontrar todos los tesoros).
  unlockMessage: "✦ Apareció un camino de estrellas… ¡sigue la flecha rosa!",

  // ✏️ Carta del final especial: se abre al llegar hasta el chico.
  finalLetter: {
    title: "Un año de conocernos.",
    body:
      "Hace un año, nuestros caminos se cruzaron por primera vez.\n\n" +
      "Encontraste todos los recuerdos de aquella noche. Cada uno de ellos es un pedacito " +
      "de la historia que empezamos a escribir hace un año.\n\n" +
      "Aunque hoy nos separen los kilómetros, cada noche miro el mismo cielo que tú " +
      "y me acuerdo de lo afortunado que soy.\n\n" +
      "Gracias por este año. Por todos los que vienen.",
    signature: "Con todo mi amor, Tomas."
  },

  // Aspecto del personaje dibujado por código (colores en formato #RRGGBB).
  player: {
    hair: "#2e1d1a",   // pelo
    skin: "#c08560",   // piel trigueña
    outfit: "#24212b", // vestido negro
    legs: null,        // null = piernas del tono de la piel (o un color, p. ej. "#1a1720" para medias negras)
    accent: "#f6d27a"  // broche de estrella en el pelo
  },

  // El chico que espera al final del puente (tú). Colores en formato #RRGGBB.
  boy: {
    hair: "#3a2820",     // pelo
    skin: "#f3c4a2",     // piel color durazno
    hoodie: "#1e1c24",   // buzo negro
    stripes: "#d8323f",  // líneas rojas del buzo
    pants: "#17161c",    // pantalón negro
    shoes: "#f4f4f6"     // zapatos blancos
  },

  // Sprite propio del chico (opcional), mismo formato que playerSprite.
  // Usa 3 filas (abajo, izquierda, derecha); la animación de saludo usa los cuadros 2 y 3.
  boySprite: null,

  // Sprite propio del personaje (opcional). Déjalo en null para usar el dibujado.
  // Formato: una imagen con 4 filas (abajo, izquierda, derecha, arriba) y
  // `frames` columnas por fila. Ver README → "Reemplazar el personaje".
  // playerSprite: { src: "assets/img/personaje.png", frameWidth: 24, frameHeight: 32, frames: 4 },
  playerSprite: null,

  // Música de fondo propia (opcional). Con null suena una cajita de música generada.
  // music: "assets/audio/musica.mp3",
  music: null,

  /* ------------------------------------------------------------------------
     TESOROS
     - id:        identificador único (sin espacios). Si lo cambias, ese tesoro
                  se considera nuevo en el progreso guardado.
     - title:     nombre del recuerdo (se ve en el Diario).
     - position:  casilla del mapa { x: columna, y: fila }, contando desde 0
                  arriba a la izquierda. Si cae sobre un obstáculo, el juego lo
                  mueve a la casilla libre más cercana.
     - question:   todas son de opción múltiple.
         text:     la pregunta.
         options:  lista de opciones (lo ideal son 3 o 4).
         answer:   la opción correcta, escrita igual que en options (no
                   importan mayúsculas ni tildes). También puede ser un hash
                   "sha256:..." (ver tools/hash.html) para que no se pueda
                   leer en el código.
         hint:     (opcional) pista que aparece después del primer fallo.
     - reward: la recompensa. Tipos: "letter", "thought", "image", "audio".
     ------------------------------------------------------------------------ */
  treasures: [
    {
      id: "primer-mensaje",
      title: "Las primeras interacciones",
      position: { x: 9, y: 8 }, // claro del bosque
      question: {
        text: "Cuantas interacciones tuvimos esa noche en total?",
        options: ["3", "2", "4", "6"],
        answer: "6",
        hint: "Contando cuando nos presentaron..."
      },
      reward: {
        type: "letter",
        title: "Cómo empezó todo",
        body:
          "Te conocí luego de mucho tiempo viendote en fotos.\n\n" +
          "Esa noche no tenía planes. Iba a ser una fiesta como cualquier otra, " +
          "hasta que apareciste tú. Sabía que estarías ahí y traté de verme lo mejor posible para deslumbrarte, el deslumbrado fuí yo.\n\n" +
          "Me acuerdo de lo nervioso que estaba y lo divina que me pareciste, no pude dejar de mirarte.",
        signature: "— T"
      }
    },
    {
      id: "pensamiento-lago",
      title: "Lo que pensé al verte",
      position: { x: 31, y: 14 }, // orilla del lago
      question: {
        text: "¿Qué hice cuando supé que estaba entrando al baño de mujeres y que tu te habías dado cuenta?",
        options: ["Me dió igual", "Pedí perdón", "Hice show y me reí incomodamente", "Lloré"],
        // EJEMPLO de respuesta oculta: es el hash de "De música" (generado con tools/hash.html).
        // Así nadie puede leer la respuesta mirando el código. También vale escribirla normal:
        // answer: "De música"
        answer: "Hice show y me reí incomodamente"
      },
      reward: {
        type: "thought",
        text: "\"Que niña tan linda y única. Que sonrisa tan hermosa, me encanta su piercing. Su vestido está espectacular.\""
      }
    },
    {
      id: "constelacion",
      title: "Nuestro cielo",
      position: { x: 39, y: 25 }, // entre las rocas
      question: {
        text: "En que momento intenté disimular la risa y aún así se me escapó?",
        options: ["Comiendo en la mesa de dulces", "Tomando las fotos enfocandote a ti", "Baño con tu cara azul", "Al despedirnos"],
        answer: "Baño con tu cara azul"
      },
      reward: {
        type: "image",
        src: "assets/img/constelacion.svg",
        alt: "Mapa de estrellas de la noche en que nos conocimos",
        caption: "Así de lindo estaba el cielo la noche en que nos conocimos. (Espera que cargue la imagen)"
      }
    },
    {
      id: "nuestra-cancion",
      title: "La primer canción que me recordó a ti",
      position: { x: 9, y: 26 }, // pradera de flores
      question: {
        text: "Te dije que le conté a alguien sobre ti esa noche, que le dije a esa persona?",
        options: ["Me pareció linda Brianna", "No hemos podido hablar tanto pero la quiero conocer", "Me enamoré de una niña con cara azul", "No me gustó"],
        answer: "Me enamoré de una niña con cara azul"
      },
      reward: {
        type: "audio",
        src: "assets/audio/fragmento.wav",
        title: "QUE PUTAS",
        caption: "Una canción de mi cantante favorito, para mi persona favorita."
      }
    },
    {
      id: "despedida",
      title: "Luego de la fiesta",
      position: { x: 25, y: 31 }, // final del camino sur
      question: {
        text: "Que sucedió 2 días después de la fiesta, el motivo por el cual te seguí, aparte de las ganas de conocerte.",
        options: ["Maria Jose me dijo", "Me empezaste a salir en todo lado", "Solo lo hice", "Para ver que sucedía"],
        answer: "Me empezaste a salir en todo lado",
        hint: "Fue una señal..."
      },
      reward: {
        type: "letter",
        title: "Después de la fiesta",
        body:
          "Tu cara no salía de mi cabeza.\n\n" +
          "Quedé pensando en ti y lo linda que te veías, y en las ganas que tenía de hablarte. " +
          "Me empezaste a salir en todo lado y supe que no era casualidad. Tenía que intentarlo, me alegra tanto haberlo hecho.",
        signature: "— T"
      }
    }
  ],

  /* ------------------------------------------------------------------------
     MAPA (opcional de editar)
     Cada carácter es una casilla de 32×32. Las filas pueden tener distinto
     largo. Leyenda:
       ' ' cielo (vacío, no se puede pisar)   '.' pasto        ',' flores
       '=' camino                            '~' agua         '*' luces mágicas
       'T' árbol                              'Y' pino         'R' roca
       'L' farol                              '#' arbusto      'B' banco
       'P' punto de inicio del personaje (debe haber uno)
       '%' puente de estrellas: es vacío hasta que encuentra todos los tesoros;
           ahí aparece y lleva hasta el chico
       'N' el chico (tú), que espera al final del puente
     ------------------------------------------------------------------------ */
  map: [
    "",
    "                              ..",
    "                           .......",
    "                  ...     ....R.T..",
    "                ....Y...............",
    "            .....T#.....==.....~~~~..",
    "         .......T.T.....==L..~~~~~~~...",
    "        ....YYYTT.Y.....==..~~~~~~~~~~..",
    "       .....R..*T*Y.....==..~~~~~~~~~~~..",
    "     .......TT.TTTY..#.L==..~~~~~~~~~~~~..",
    "    ..T......Y....*.....==..~~~~~~~~~~~~~..",
    "   ...T....TTT*..Y...T..==...~~~~~~~~~~~~~...",
    "    ..Y.TY...TY.Y.T.T...=======~~~~~~~~~.....            .....",
    "    ...TTY*T.T..........==*.......~~~.T...T...          ..,.,..",
    "     ..T.TYT.YTYY...#...==...#..........Y.....         .L..T..L.",
    "      ...........R...L..==..L..B............T.         .,.....,.",
    "      ..L......L......======.....L.......L....L       ..*.,.,.*..",
    "     .===========================================%%%%%===..N.....",
    "    ..==================P========================%%%%%===........",
    "   ........=..........======........=........TT.L.    ..*.,.,.*..",
    "   .,#.,,,,=,.,.,..,.L..==..L.#.....=..R.T...RR..      .,.....,.",
    "   .,..,T.L=,,..,.,.#T..==...TT..R..=LRR...T....        ..,.,..",
    "   ..,.,.,,=,.,,..,....*==.....R.R..=...T.....           .....",
    "    ...,.,.=..,.,,.,.T..==.......R..=....R..",
    "     .,,...=,.........T.==..T..R....=......",
    "     ...B..=.,,.,,,....L==..R.T..TR........",
    "     ........,.,..,,....==....TRR.........",
    "      .......,...#,,....==.T.....R.......",
    "        ....#..,.,.,T...==..T......RR...",
    "          ..,,,....,....==L....RR.R.R..",
    "           .............==.....R.R....",
    "                     ...==.....RR....",
    "                      ............",
    "                       .......",
    "                        ....",
    ""
  ]
};
