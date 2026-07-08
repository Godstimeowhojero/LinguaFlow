import type { LanguagePack } from '@/lib/languages/types';

/** Spanish (Castilian). Extend accents later (es-MX, es-AR, ...) as data. */
export const es: LanguagePack = {
  id: 'es',
  name: 'Spanish',
  flag: '🇪🇸',
  learners: '12M learners',
  azureLocaleDefault: 'es-ES',
  teacherGreeting: '¡Hola! Soy tu profe. Toca cualquier palabra para escucharla y luego inténtalo tú.',
  accents: [
    {
      id: 'es-ES',
      name: 'Castilian',
      azureLocale: 'es-ES',
      ttsVoice: 'es-ES-ElviraNeural',
      flag: '🇪🇸',
    },
  ],
  focusPhonemes: [
    {
      symbol: 'rr',
      label: "the rolled/trilled 'rr'",
      example: 'perro',
      drill: 'El perro corre rápido alrededor del carro.',
    },
    {
      symbol: 'r',
      label: "the tapped 'r'",
      example: 'pero',
      drill: 'El toro pardo mira para otro lado.',
    },
    {
      symbol: 'ñ',
      label: "the 'ñ' as in 'niño'",
      example: 'niño',
      drill: 'El niño pequeño enseña al señor.',
    },
    {
      symbol: 'j',
      label: "the guttural 'j'",
      example: 'jamón',
      drill: 'José trabaja abajo con el jefe rojo.',
    },
    {
      symbol: 'll',
      label: "the 'll' sound",
      example: 'llave',
      drill: 'La llave amarilla llena la orilla.',
    },
  ],
  lessons: [
    {
      key: 'es-daily-warmup',
      title: 'Calentamiento Diario',
      category: 'reading',
      difficulty: 'beginner',
      scenarioKey: null,
      exercises: [
        {
          type: 'read_aloud',
          difficulty: 'beginner',
          promptText: 'Lee esta frase en voz alta.',
          referenceText: 'Buenos días, ¿cómo estás hoy?',
        },
        {
          type: 'read_aloud',
          difficulty: 'intermediate',
          promptText: "Practica la 'rr' fuerte.",
          referenceText: 'El perro de Ramón corre rápido por el parque.',
        },
      ],
    },
    {
      key: 'es-restaurante',
      title: 'En el Restaurante',
      category: 'scenario',
      difficulty: 'beginner',
      scenarioKey: 'travel_restaurant',
      exercises: [
        {
          type: 'scenario',
          difficulty: 'beginner',
          promptText: 'Pide la comida al camarero.',
          referenceText: 'Quería una paella y un vaso de agua, por favor.',
        },
      ],
    },
    {
      key: 'es-quiz-basics',
      title: 'Cuestionario de Vocabulario',
      category: 'quiz',
      difficulty: 'beginner',
      scenarioKey: null,
      exercises: [
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: '¿Qué palabra significa la primera comida del día?',
          referenceText: 'Tomo el desayuno todas las mañanas.',
          meta: {
            question: '¿Qué palabra significa la primera comida del día?',
            choices: ['La cena', 'El desayuno', 'La merienda'],
            answer_index: 1,
            explanation: 'El desayuno es la primera comida del día.',
          },
        },
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: 'Elige la frase correcta.',
          referenceText: 'Ella va al trabajo en tren.',
          meta: {
            question: 'Elige la frase correcta.',
            choices: ['Ella van al trabajo.', 'Ella va al trabajo.', 'Ella vamos al trabajo.'],
            answer_index: 1,
            explanation: 'Con él/ella se usa la tercera persona singular: va.',
          },
        },
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: '¿Cuál es el contrario de «caro»?',
          referenceText: 'La fruta del mercado es barata y fresca.',
          meta: {
            question: '¿Cuál es el contrario de «caro»?',
            choices: ['Barato', 'Pesado', 'Vacío'],
            answer_index: 0,
            explanation: 'Barato significa que cuesta poco dinero.',
          },
        },
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: '¿Cómo pides ayuda con cortesía?',
          referenceText: '¿Podrías ayudarme, por favor?',
          meta: {
            question: '¿Cómo pides ayuda con cortesía?',
            choices: ['Dame eso.', '¿Podrías ayudarme, por favor?', 'Ayúdame ya.'],
            answer_index: 1,
            explanation: '«¿Podrías… por favor?» es la forma cortés de pedir algo.',
          },
        },
      ],
    },
  ],
};
