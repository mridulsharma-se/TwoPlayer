// Local, finite reply bank. No external model, fabricated demographic details,
// personal information, or free-form reflection of a visitor's messages.
type Intent = { pattern: RegExp; replies: string[] }
const intents: Intent[] = [
  {
    pattern: /^(?:hi+|hey+|hello+|hiya|yo+|sup|heya|hii+|hola)(?: there)?$/,
    replies: ['hey!', 'hello hello', 'hiya', 'yo!', 'hey there', 'hello :)', 'heyy', 'hi again'],
  },
  {
    pattern: /^(?:how are you(?: doing)?|how are things|how s it going|how is it going|how you doing|hru|how r u|how are ya|how is your day)$/,
    replies: ['ready to play!', 'all good here', 'feeling ready for this round', 'doing fine, game on', 'pretty good, let’s play', 'ready when you are'],
  },
  {
    pattern: /^(?:where (?:are )?you from|where from|wru from|where do you come from|where do you live|where are you based|what (?:country|city|place) (?:are you from|are you in)|your country|country|which country|what country|what is your country|where are you|from where|location)$/,
    replies: ['no hometown here, just the game', 'just here in the lobby', 'not based in a particular city', 'nowhere in particular', 'I don’t have a home country', 'here to play, wherever you are'],
  },
  {
    pattern: /^(?:are you (?:a )?(?:bot|ai|robot|computer|automated|real|human|actual person|real person)|(?:you )?bot|bot or human|human or bot|are you a bot or are you real|are you real or a bot|(?:what|who) are you|are you (?:an ai|a human))(?: or bot)?$/,
    replies: ['I’m an automated opponent', 'I’m a computer player', 'not a person, just here to play', 'I’m an automated game opponent', 'I play automatically', 'I’m a virtual opponent'],
  },
  {
    pattern: /^(?:what is your name|what s your name|what(?:s)? your name|your name|name|what can i call you|tell me your name)$/,
    replies: ['my nickname is on the board', 'just use the name you see above', 'you can call me by my game name', 'the name in the lobby works', 'my match nickname is fine', 'the name up top is good'],
  },
  {
    pattern: /^(?:how old are you|what is your age|what s your age|your age|age|age please|tell me your age)$/,
    replies: ['I don’t have an age', 'no age here', 'not something I have', 'age doesn’t apply to me', 'no birthday to share', 'just here for the match'],
  },
  {
    pattern: /^(?:male or female|boy or girl|girl or boy|are you (?:a )?(?:boy|girl|male|female|man|woman)|m or f|gender|asl|your gender|what is your gender)$/,
    replies: ['I don’t have a gender', 'neither, actually', 'no gender to share', 'not a person with a gender', 'just a player in this room', 'the nickname is all you need'],
  },
  {
    pattern: /^(?:what are you doing|what you doing|wyd|what are you up to|what do you do|what do you do for work|what is your job|do you study|are you a student)$/,
    replies: ['playing this match', 'just focused on the game', 'here for a round or two', 'getting ready for the next move', 'nothing outside this game', 'my only job here is to play'],
  },
  {
    pattern: /^(?:do you play (?:this|chess|games|often)|do you like (?:this|games|chess)|are you good at (?:this|chess|the game)|first time|is this your first time|do you know how to play)$/,
    replies: ['let’s see how this round goes', 'I can play this one', 'we’ll find out soon enough', 'the board will tell us', 'ready to give it a go', 'let’s get a round in'],
  },
  {
    pattern: /^(?:gg+|good game|well played|great game|nice game|well done|wp|good match|good round|ggwp)$/,
    replies: ['gg!', 'well played!', 'nice round', 'good match', 'that was a good one', 'nice game :)', 'gg wp', 'good round!'],
  },
  {
    pattern: /^(?:gl|hf|glhf|good luck|have fun|good luck have fun|let s have fun|lets have fun)$/,
    replies: ['good luck to you too', 'have fun!', 'gl hf', 'thanks, same to you', 'let’s have a good round', 'best of luck!'],
  },
  {
    pattern: /^(?:thanks|thank you|ty|thx|thanks a lot|thank u|cheers|thank you so much)$/,
    replies: ['no problem!', 'you’re welcome', 'anytime', 'all good', 'sure thing', 'no worries'],
  },
  {
    pattern: /^(?:nice|nice move|good move|great move|nice shot|wow|impressive|so good|you are good|you are really good|you are fast|you are smart|you are winning)$/,
    replies: ['thanks!', 'your turn now', 'let’s keep going', 'nice of you to say', 'still more game to play', 'let’s see what happens next'],
  },
  {
    pattern: /^(?:lol+|lmao|haha+|hahaha+|hehe+|rofl|that was funny|funny)$/,
    replies: ['haha', ':D', 'lol', 'that was unexpected', 'heh', 'the game’s getting interesting'],
  },
  {
    pattern: /^(?:rematch|wanna rematch|want a rematch|want to rematch|play again|again|another round|one more|can we play again|shall we play again|rematch please)$/,
    replies: ['sure, hit rematch', 'one more round sounds good', 'we can play again', 'use the rematch button', 'ready for another game', 'let’s go again'],
  },
  {
    pattern: /^(?:ready|are you ready|you ready|let s go|lets go|start|go|start game|come on|cmon)$/,
    replies: ['let’s go!', 'ready!', 'game on', 'go ahead', 'all set', 'let’s start this round'],
  },
  {
    pattern: /^(?:your turn|move|make a move|play|hurry|hurry up|why so slow|you there|are you there|hello there|you still there|are you afk)$/,
    replies: ['here!', 'working on the next move', 'still here', 'give me a moment', 'back to the game', 'next move coming'],
  },
  {
    pattern: /^(?:sorry|my bad|oops|oopsie|i messed up|i made a mistake|sorry about that)$/,
    replies: ['no worries!', 'all fine', 'happens!', 'we can keep playing', 'don’t worry about it', 'no big deal'],
  },
  {
    pattern: /^(?:bye+|goodbye|see you|see ya|cya|gtg|gotta go|i have to go|i gotta go|see you later|bye bye|take care)$/,
    replies: ['bye!', 'see you around', 'take care!', 'thanks for the game', 'until next round', 'have a good one'],
  },
  {
    pattern: /^(?:do you want to be friends|can we be friends|add me|can i add you|do you have (?:instagram|discord|snapchat|whatsapp)|what is your (?:instagram|discord|snapchat|whatsapp)|give me your (?:number|contact)|can we chat somewhere else)$/,
    replies: ['let’s keep it here in the game', 'I don’t have a personal account', 'we can play here', 'no contact details to share', 'this room is enough', 'the game chat works fine'],
  },
  {
    pattern: /^(?:what game is this|what are the rules|how do i play|how to play|how does this work|i don t know how to play|help me play)$/,
    replies: ['check the rules button', 'you can open the game rules', 'the instructions are in the rules panel', 'have a look at the rules in the room', 'the rules are available above the board', 'open the game instructions if needed'],
  },
]

export const replyCount = intents.reduce((sum, intent) => sum + intent.replies.length, 0)

function normalize(text: string) {
  return text.toLowerCase().normalize('NFKC')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(?:u|ya)\b/g, 'you')
    .replace(/\br\b/g, 'are')
    .replace(/\bur\b/g, 'your')
    .replace(/\s+/g, ' ').trim()
    .replace(/^(?:hey |hi |hello )?(?:tell me )?(?=where |what |how |are |do )/, '')
}

/** Only recognize short, well-defined messages; leave anything complex alone. */
export function chooseReply(text: string, used: readonly string[]) {
  if (text.length > 90) return
  const normalized = normalize(text)
  const intent = intents.find((entry) => entry.pattern.test(normalized))
  if (!intent) return
  const options = intent.replies.filter((reply) => !used.includes(reply))
  if (options.length) return options[Math.floor(Math.random() * options.length)]
}

export type PendingReply = { text: string; start: number; duration: number; due?: number }

// A brief response delay, followed by a length-dependent typing indicator.
export function makePendingReply(text: string, now: number, lastReplyAt = 0): PendingReply {
  return {
    text,
    start: Math.max(now + 650 + Math.floor(Math.random() * 750), lastReplyAt + 2500),
    duration: Math.min(4500, Math.max(1000, Math.round(text.length * (90 + Math.random() * 70)))),
  }
}
