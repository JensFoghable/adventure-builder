# Mod proofs

JUnit cases that drive the real rule engine of `adventure-chests-mod` with a level's generated definition. The TS
prover models the rules; these check the engine itself, for levels whose order depends on monster counts.

Run one by copying it into `adventure-chests-mod/src/test/java/adventurechests/`, then, from the mod:

```sh
JAVA_HOME="<a JDK 21>" HIGHWATCH_DEFINITION="<adventure-builder>/tools/out/the-siege-of-highwatch/<template>.json" \
  ./gradlew test --tests adventurechests.HighwatchWavesProof --offline -i
```

Take the copy out of the mod again afterwards; it is not part of the mod.

- `HighwatchWavesProof`: the four rules of The Siege of Highwatch fire in order, horn, towers, keep, victory, and none
  of them before the horn even after the 240-sample timeout. This holds both when summoned monsters are counted at
  once and when the count lags one sample.
