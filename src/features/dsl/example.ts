export const EXAMPLE_SOURCE = `// Cool Feature For Me — puzzle & sequence language
// Entry syntax:  keyword <name> [key: value, ...] [{ block }]
// Properties:    key: value

puzzle demo-vault {
  name: "The Sealed Vault"
  description: "Pull the lever and socket the sun rune."

  switch lever {
    label: "Ancient Lever"
  }

  socket runeSocket {
    label: "Rune Socket"
    accepts: [sun, moon, star]
    correct: sun
  }

  rule solve once {
    when allOf {
      elementState elementId: lever, equals: true
      elementsCorrect elementIds: [runeSocket]
    }
    do {
      playSequence {
        shake intensity: 10, duration: 400
        colorGrade preset: tint, tint: "#aa0000", duration: 1500
      }
      notify message: "The vault grinds open!", type: info
      setSolved
    }
  }
}

// A standalone sequence — hit "Preview" to play it.
sequence spooky {
  filmGrain amount: 0.15, duration: 2000
  warp async amplitude: 8, duration: 2000
  sound src: "sounds/creak.ogg", volume: 0.7
}

// A cutscene — "character <id> <action>", "fx { ... }" embeds a sequence.
cutscene arrival {
  name: "The Arrival"

  background depth: 1.2
  character hero enter from: left, x: 0.32
  dialogue speaker: "Hero", text: "So this is where the ritual takes place."
  character villain enter from: right, x: 0.68, flip: true
  filter target: background, filter: grayscale, duration: 900
  dialogue speaker: "Villain", text: "You are too late, wanderer."
  fx {
    shake intensity: 10, duration: 400
  }
  character villain exit from: right
  end
}
`;
