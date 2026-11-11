// Réponses canoniques du test d'entrée, dans le même ordre que
// `entry_test_questions` dans frontend/messages/{fr,en}.json.
// -1 = toutes les réponses comptent juste (question déclarative).
// Les index de réponse ne doivent JAMAIS être renvoyés au client :
// le scoring se fait ici pour empêcher la triche.
export const ENTRY_TEST_SECTIONS: { id: string; answers: number[] }[] = [
  { id: "logic", answers: [0, 1, 0, 2, 2] },
  { id: "problem", answers: [1, 1, 2, 1, 2] },
  { id: "attention", answers: [1, 0, 1, 1, 1] },
  { id: "motivation", answers: [1, -1, 1, 1, 2] },
]
