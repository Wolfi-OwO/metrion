# UC-08 Ask the assistant

|               |                                                        |
| ------------- | ------------------------------------------------------ |
| Primary actor | Account owner                                          |
| Goal          | Get an answer about the own metrics in plain language. |
| Trigger       | The owner types a question.                            |

## Preconditions

- The owner is signed in.
- A language model is configured.

## Main success scenario

1. The owner asks a question.
2. The assistant reads the owner's own data.
3. The answer is shown and can be cleared later.

## Extensions

- 1a. Too many questions in a short time: the owner has to wait.

## Postconditions

- The conversation is stored until the owner clears it.
