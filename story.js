const say = (who, text, direction) => ({ who, text, ...direction });
const question = (who, text, options, correct, direction) => ({ who, text, options, correct, ...direction });
const dorm = { room: 'dorm', loc: 'Fall 2023 • Anima’s dorm', spawn: [0, .1, .15] };
const classSeats = {
  camera: { x: 0, z: -.75, heading: .95, height: 3.4, distance: 5.4 },
  places: [{ x: -.65, z: -.52, heading: Math.PI }, { x: .65, z: -.52, heading: Math.PI }]
};
const examSeats = {
  camera: { x: 0, z: -2.1, heading: 1.35, height: 3.7, distance: 5.5 },
  places: [{ x: -1.3, z: -2.02, heading: Math.PI }, { x: 1.3, z: -2.02, heading: Math.PI }]
};
const hallwayCouch = {
  camera: { x: 0, z: -3.65, heading: -.27, height: 3.55, distance: 5.1 },
  places: [{ x: -.63, z: -3.79, heading: .16 }, { x: .63, z: -3.79, heading: -.16 }]
};
const livingRoomCouch = {
  camera: { x: 4, z: -4.1, heading: -1.31, height: 3.7, distance: 5.5 },
  places: [{ x: 3.37, z: -4.79, heading: .16 }, { x: 4.63, z: -4.79, heading: -.16 }]
};
const missions = [
  {
    title: 'The second row', loc: 'uOttawa • Calculus I • Fall 2023', room: 'class', p: 'Anima',
    targets: [
      { x: 0, z: 0, label: 'Talk to Sophie', npc: 'Sophie', home: [.65, .2], seats: classSeats, sitAt: 2, lines: [
        say('Anima', 'Hey… can I sit beside you?'), say('Sophie', 'Yeah, of course.'),
        say('Anima', 'My French is not that good. Is it okay if we talk in English?'), say('Sophie', 'Yeah!'),
        say('Narrator', 'Anima was nervous. Sophie was shy. Neither knew this would become a very important seat.'),
        say('Sana Keita', 'Welcome to Calculus I. Let’s begin.'), say('Narrator', 'A lecture later, class lets out.')
      ] },
      { x: 3.5, z: -.5, label: 'Ask for Sophie’s Instagram', lines: [
        say('Anima', 'Can I have your Instagram?'), say('Sophie', 'Yeah, of course!'),
        say('Narrator', 'You swap Instagram handles before heading home.')
      ] },
      { ...dorm, x: 0, z: 0, label: 'Check your phone', auto: true, lines: [
        say('Anima', 'Wait… what was her name again?', { phone: true })
      ] }
    ]
  },
  {
    title: 'A familiar face', loc: 'uOttawa • ITI 1520', room: 'lab', p: 'Anima',
    targets: [{ x: -3, z: -2, label: 'Find Sophie in Python class', npc: 'Sophie', lines: [
      say('Anima', 'Oh! It’s you from calculus!'), say('Sophie', 'Hi!'),
      say('Narrator', 'Second encounter unlocked. Still working on remembering names.'),
      say('Madame Diana', 'Today, we are going to write some Python.'), say('Anima', 'How hard can it possibly be?'),
      say('Narrator', 'Famous last words.')
    ] }]
  },
  {
    title: 'The risky DM', loc: 'Fall 2023 • Study room', room: 'study', p: 'Sophie',
    targets: [
      { room: 'sophieHome', loc: 'Fall 2023 • Sophie’s place', spawn: [0, 3], x: 0, z: 0, label: 'Send the Instagram message', lines: [
        say('Sophie', 'Should I text her on Instagram? I don’t want to bother her…', { phone: true }),
        question('Instagram', 'What do you send?', ['Hey! Could you help me with logarithms?', 'Delete Instagram and flee'], 0, { phone: true }),
        say('Anima', 'Of course!! Let’s study together.', { scene: { ...dorm, p: 'Anima' }, phone: true })
      ] },
      { x: 2, z: 0, label: 'Study logarithms with Anima', npc: 'Anima', lines: [
        say('Sophie', 'Okay, so how do logarithms work?'), question('Anima', 'What is log₂(8)?', ['2','3','8'], 1),
        question('Anima', 'What is log₁₀(100)?', ['1','2','10'], 1), say('Sophie', 'Ohhh, okay!'),
        say('Narrator', 'Study partner unlocked.')
      ] },
      { x: -4, z: -2, label: 'Meet Omar for calculus help', npc: 'Omar', lines: [
        say('Omar', 'Remember, a logarithm is the inverse of an exponential.'), say('Anima', 'Omar is literally saving us.'),
        say('Sophie', 'For real.'), say('Narrator', 'Favourite calculus TA unlocked.')
      ] }
    ]
  },
  {
    title: 'The crush chronicles', loc: 'Campus • Study session', room: 'study', p: 'Sophie',
    targets: [{ x: 0, z: -1, label: 'Study with Anima', npc: 'Anima', lines: [
      say('Sophie', 'Okay, let’s actually study today.'), say('Anima', 'Okay BUT let me tell you what happened with my crush first.'),
      say('Narrator', 'Thirty minutes later…'), say('Anima', 'And THEN—'), say('Sophie', 'We have not done a single question.'),
      say('Anima', 'Wait, one more thing.'), say('Sophie', 'Your nuts.'), say('Anima', 'Your nuts.'),
      say('Narrator', 'Both laugh. Productivity: 0%. Friendship: 100%.')
    ] }]
  },
  {
    title: 'The Python disaster', loc: 'ITI 1520 • Midterm day', room: 'exam', p: 'Sophie',
    targets: [
      { x: 0, z: -.95, label: 'Sit down and take the midterm', npc: 'Anima', home: [1.32, -1.5], seats: examSeats, lines: [
        say('Narrator', 'The exam begins. Academic wanted level: ★★★★★'),
        question('Python midterm', 'What does print(len([1, 2, 3])) output?', ['2','3','Error'], 1),
        question('Python midterm', 'What is 2 ** 3?', ['6','8','9'], 1),
        say('Narrator', 'The remaining questions appear to have been written in another dimension.'),
        say('Narrator', 'Time’s up. You hand in your exams.')
      ] },
      { room: 'hall', loc: 'ITI 1520 • After the midterm', spawn: [0, 1.45], x: 0, z: 0, label: 'Talk after the exam', npc: 'Anima', auto: true, lines: [
        say('Sophie', 'What on earth was that?'), say('Anima', 'I think I have forgotten how to code.')
      ] }
    ]
  },
  {
    title: 'The couch of despair', loc: 'Outside the exam room', room: 'couch', p: 'Anima',
    targets: [
      { x: 0, z: -2, label: 'Sit on the couch with Sophie', npc: 'Sophie', home: [.7, -3.48], seats: hallwayCouch, lines: [
        say('Narrator', 'You sit together on the couch outside the exam. Neither of you knows what to say.'),
        say('Sophie', '…'), say('Anima', '…'), say('Narrator', 'Several existential crises later.'),
        say('Sophie', 'That was brutal.'), say('Anima', 'At least we suffered together.')
      ] },
      { x: 5, z: 0, label: 'Talk to Nicholas', npc: 'Nicholas', lines: [
        say('Nicholas', 'Let’s work through the Python concepts together.'), say('Sophie', 'We needed that.'),
        say('Anima', 'Nicholas appreciation club: two members.'), say('Narrator', 'Hope restored.')
      ] }
    ]
  },
  {
    title: 'The roommate era', loc: 'Summer • Your shared house', room: 'house', p: 'Anima',
    targets: [
      { x: -4, z: -3, label: 'Make food for Sophie', lines: [
        say('Anima', 'I made you some food!'), say('Sophie', 'Aww, thank you!'),
        say('Narrator', 'Sophie takes a bite.', { taste: true }), say('Sophie', 'It’s spicy!'),
        say('Narrator', 'Roommate perk unlocked: homemade meals.')
      ] },
      { x: 3.8, z: -3.1, label: 'Watch Business Proposal', npc: 'Sophie', seats: livingRoomCouch, lines: [
        say('Sophie', 'One more episode?'), say('Anima', 'Obviously.'),
        say('Narrator', 'One episode becomes a whole evening. No regrets.')
      ] },
      { x: 0, z: 2, label: 'Make a TikTok and sing together', lines: [
        say('Anima', 'Lovers or Déjà Vu?'),
        question('Sophie', 'Pick our soundtrack.', ['Lovers', 'Déjà Vu'], -1, { tiktok: true }),
        say('Narrator', 'You sing together and film another ridiculous TikTok.'),
        say('Sophie', 'Your nuts.'), say('Anima', 'Your nuts.'), say('Narrator', 'Uncontrollable laughter. Again.')
      ] }
    ]
  },
  {
    title: 'From 17 to 21', loc: 'uOttawa • Fourth year • 2026', room: 'garden', p: 'Sophie',
    targets: [
      { x: -4, z: -1, label: 'Remember the first class', lines: [say('Narrator', 'You were 17 when you met. A nervous question in the second row changed everything.')] },
      { x: 4, z: -3, label: 'Remember the summers', lines: [say('Narrator', 'The studying, cooking, shows, songs, TikToks and all those conversations. Ordinary days became favourite memories.')] },
      { x: 0, z: -7, label: 'Head to the birthday party', lines: [say('Narrator', 'Now you’re 21. And there is one more mission today.')] }
    ]
  },
  {
    title: 'The birthday party', loc: 'Apartment party room • 5:30 PM', room: 'party', p: 'Sophie',
    targets: [
      { x: -4, z: -2, label: 'Say hi to Josh', npc: 'Josh', lines: [say('Josh', 'Happy birthday, Sophie!'), say('Sophie', 'Thank you!')] },
      { x: -2.3, z: -3.2, label: 'Say hi to Aya', npc: 'Aya', lines: [
        say('Aya', 'Here’s to 21, Sophie! I’m so glad we get to celebrate with you.'), say('Sophie', 'Aww, thanks, Aya!')
      ] },
      { x: 4, z: -2, label: 'Say hi to Nolan and Alyssa', npc: 'Alyssa', lines: [say('Alyssa', 'Happy 21st!'), say('Nolan', 'Happy birthday!')] },
      { x: 0, z: -5, label: 'Join everyone at the cake', npc: 'Anima', lines: [
        say('Everyone', 'SURPRISE! Happy birthday, Sophie!'), say('Sophie', 'Wait, what are we doing?'),
        say('Anima', 'We’re about to play a game I made for your birthday.'), say('Sophie', 'What game?'), say('Anima', 'This game.'),
        say('Anima', 'Happy birthday Queenie poo!'),
        say('Sophie', 'Your nuts.'), say('Anima', 'Your nuts.'), say('Narrator', 'Look around. You’re literally at this party right now.')
      ] }
    ]
  }
];

const additionalCast = {
  class: [['Sana Keita', 0, -7.8]],
  lab: [['Madame Diana', 0, -7.8]],
  party: [['Nolan', 5, -3, -.5]]
};
