import type { Game } from './catalog.ts'

type Guide = {
  slug: string
  intro: string
  tipTitle: string
  tip: string
  question: string
  answer: string
}

export const guides: Record<Game, Guide> = {
  chess: {
    slug: 'chess',
    intro:
      'Play a free game of chess online with a friend or a random opponent. See legal moves, chat between turns and ask for a rematch without signing up.',
    tipTitle: 'A first move that frees two pieces',
    tip: 'As White, move your king’s pawn from e2 to e4. That opens a diagonal for the bishop on f1 and another for the queen on d1. Try bringing a knight towards the centre next.',
    question: 'What is the difference between checkmate and stalemate?',
    answer:
      'In checkmate the king is under attack and no legal move saves it. In stalemate the player to move has no legal move, but the king is safe. That ends the game in a draw.',
  },
  tic: {
    slug: 'tic-tac-toe',
    intro:
      'Play Tic-Tac-Toe online for two players on a 3×3 board. Invite a friend or meet a stranger for a quick game of noughts and crosses.',
    tipTitle: 'Set up a fork',
    tip: 'Say X holds the top left and bottom middle, while O holds the centre and top right. Put X in the bottom left. You block the diagonal and threaten to win down the left or across the bottom.',
    question: 'Why is the centre a good opening?',
    answer:
      'Four winning lines cross the centre. A corner belongs to three lines and the middle of an edge belongs to two. If the other player opens in a corner, taking the centre keeps the most options open.',
  },
  four: {
    slug: 'connect-four',
    intro:
      'Play Connect Four online for free. Challenge a friend or a stranger to drop discs and build a line of four on a seven-column board.',
    tipTitle: 'Look one space above your move',
    tip: 'Before dropping a disc, check what will land on top of it. You might be building the support your opponent needs for the final disc in a diagonal.',
    question: 'Can one move create two winning spots?',
    answer:
      'Yes. Three adjacent discs on the bottom row with an empty space at each end give you two playable threats. Unless your opponent can win immediately, they can only block one.',
  },
  rps: {
    slug: 'rock-paper-scissors',
    intro:
      'Settle a debate with a free online game of Rock Paper Scissors. Send a private link or play a stranger. The first player to win two hands takes the match.',
    tipTitle: 'Watch what happens after a loss',
    tip: 'If your friend loses with rock, watch whether they copy the winning paper on the next hand. If that becomes a pattern, try scissors the next time it happens.',
    question: 'Can the other player see my choice if I pick first?',
    answer:
      'Your pick stays hidden until both players have chosen. If you both pick the same hand, the score stays where it is and you play another hand.',
  },
  draw: {
    slug: 'draw-and-guess',
    intro:
      'Play a two-player drawing and guessing game online. Sketch a secret word, guess your partner’s drawing in chat and try to beat the clock together.',
    tipTitle: 'Draw the part that gives it away',
    tip: 'For a bicycle, start with two big circles and a triangle between them. Your partner can start guessing while you add the handlebars. Save the spokes for last.',
    question: 'How much is a hint worth?',
    answer:
      'A correct guess with 25 seconds left earns 125 points. Use one letter hint and the same guess earns 105. If a hint helps you solve a word you would miss, you can still win together.',
  },
  type: {
    slug: 'typing-race',
    intro:
      'Race a friend or a random opponent in a free online typing test. Type the same passage, track each other’s progress and see the winning speed in WPM.',
    tipTitle: 'Keep your eyes a word ahead',
    tip: 'Read the first few words during the countdown. Look for capitals and commas before you reach them. Progress stops at the first wrong character, so fix it as soon as you see it.',
    question: 'How is typing speed calculated?',
    answer:
      'Five characters count as one word, including spaces and punctuation. Finishing a passage of 150 characters in 30 seconds works out to 60 words per minute.',
  },
  ships: {
    slug: 'battleship',
    intro:
      'Play Battleship online with a friend or stranger. Hide three ships on a 7×7 grid, take turns calling shots and sink the other fleet first.',
    tipTitle: 'Search in a checkerboard pattern',
    tip: 'Try every other square in a row, then switch starting columns in the next row. Even the shortest ship covers two adjacent squares, so part of every ship must touch this pattern.',
    question: 'Where should I fire after a hit?',
    answer:
      'Check the squares directly above, below and beside the hit. Ships run horizontally or vertically. A second hit in line gives you a direction to follow.',
  },
  five: {
    slug: 'five-in-a-row',
    intro:
      'Play Five in a Row online on a 9×9 board. Place stones against a friend or stranger in this two-player version of Gomoku.',
    tipTitle: 'Make room on both ends',
    tip: 'Three stones in a row near the middle are often stronger than three against an edge. Look for a fourth move that leaves both ends empty so your opponent cannot block both in one turn.',
    question: 'Does a line of six stones count?',
    answer:
      'Yes. This board accepts any unbroken line of five or more. Filling the gap between two stones on one side and three on the other wins immediately.',
  },
  animal: {
    slug: 'guess-the-animal',
    intro:
      'Guess the mystery animal from a growing set of clues. Take turns with a friend or a stranger in this free two-player guessing game.',
    tipTitle: 'Put the clues together',
    tip: '“I can swim” leaves plenty of choices. Add “I hatch from an egg” and you can rule out a dolphin. Keep both clues in mind when you make your next pick.',
    question: 'Can the same animal be the answer twice?',
    answer:
      'Once a player solves an animal, it leaves the pool for the rest of that match. The other player gets the first guess on the next puzzle.',
  },
  memory: {
    slug: 'memory-match',
    intro:
      'Flip cards in a free online memory game for two players. Remember where the eight pairs are hiding and collect more matches than your opponent.',
    tipTitle: 'Give each card an address',
    tip: 'Label the rows A to D in your head and the columns 1 to 4. When a pair misses, remember both places before flipping a new card. You might find a match for one of them.',
    question: 'Do I get another turn after a match?',
    answer:
      'Yes. Keep turning over pairs until you miss. With eight pairs in total, five pairs secure the win. Four pairs each ends in a tie.',
  },
  triple: {
    slug: 'triple-match',
    intro:
      'Race another player to spot three identical tiles. Play Triple Match online with a friend or stranger and be the first to find five sets.',
    tipTitle: 'Scan for colour, then shape',
    tip: 'Start with one colour and count the shapes you see within it. If a colour appears only twice, skip it. A matching pair is easy to spot, but you need the third tile too.',
    question: 'Why did the board change while I was picking?',
    answer:
      'Both players search the same board at once. As soon as one player finds the triple, that player scores and a new set of tiles appears for both of you.',
  },
  checkers: {
    slug: 'checkers',
    intro:
      'Play checkers online for free with a friend or stranger. Jump pieces, chain captures and crown kings in a two-player game of English draughts.',
    tipTitle: 'Check the landing square',
    tip: 'Before moving a piece beside an opponent, look at the square immediately behind your piece. One of your other pieces on that square can prevent a jump by blocking the landing.',
    question: 'Why can’t I move a different piece?',
    answer:
      'A capture takes priority over a normal step. During a chain of jumps, keep using the same piece until it has no capture left. Reaching the far edge and becoming a king also ends your turn.',
  },
  mancala: {
    slug: 'mancala',
    intro:
      'Play Mancala online for two players. Count stones, earn extra turns and plan captures across six pits per side. Invite a friend or find a random opponent.',
    tipTitle: 'Earn an extra turn on the first move',
    tip: 'Each pit begins with four stones. Count four pits back from your store and pick that pit. You drop three stones along your row and the fourth into your store, so you move again.',
    question: 'What happens to the stones when one row is empty?',
    answer:
      'The player with stones still on their side collects them in their store. Count those extra stones before you choose a move that will empty your row.',
  },
  word: {
    slug: 'word-duel',
    intro:
      'Play a free word guessing game online with a friend or stranger. Use the category to find hidden letters and score the most points across three words.',
    tipTitle: 'Look for repeated letters',
    tip: 'Suppose the category is food and the word is COCONUT. Picking O reveals two spaces and earns two points on a single turn. The same goes for C.',
    question: 'Is it worth finishing a word?',
    answer:
      'Yes. You earn a point for every new letter position plus one for completing the word. If the final letter fills two blanks, that turn earns three points.',
  },
  slide: {
    slug: 'sliding-race',
    intro:
      'Race a friend or a stranger to solve a sliding tile puzzle online. You both start with the same shuffled 3×3 board and slide the numbers into order.',
    tipTitle: 'Solve one row at a time',
    tip: 'Build the top row in the order 1, 2, 3. Then use the lower two rows to put 4 above 7 on the left. The final four spaces form a small loop you can rotate into place.',
    question: 'Does the player with fewer moves win?',
    answer:
      'The first player to finish wins, even if they use more moves. Both boards start from the same arrangement, so you can compare the routes you took after the race.',
  },
  dots: {
    slug: 'dots-and-boxes',
    intro:
      'Play Dots and Boxes online with a friend or a random opponent. Draw lines between dots and claim as many of the 16 boxes as you can.',
    tipTitle: 'Count the sides on both boxes',
    tip: 'An inside line touches two boxes. Check both before drawing it. Adding a third side to either box lets the other player complete it and take another turn.',
    question: 'Can I claim two boxes with a single line?',
    answer:
      'Yes. If two neighbouring boxes are both missing only their shared edge, drawing it claims both. You still get another turn if there are lines left to play.',
  },
}

export const collections: { title: string; games: Game[] }[] = [
  { title: 'Strategy games', games: ['chess', 'checkers', 'mancala', 'ships'] },
  { title: 'Lines and grids', games: ['tic', 'four', 'five', 'dots'] },
  { title: 'Words and clues', games: ['draw', 'animal', 'word', 'type'] },
  { title: 'Quick challenges', games: ['rps', 'memory', 'triple', 'slide'] },
]

export const gamePath = (game: Game) => '/games/' + guides[game].slug + '/'
