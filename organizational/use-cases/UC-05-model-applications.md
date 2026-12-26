# UC-05 Model applications and dependencies

|               |                                              |
| ------------- | -------------------------------------------- |
| Primary actor | Account owner                                |
| Goal          | Describe what runs and what depends on what. |
| Trigger       | The owner registers an application.          |

## Preconditions

- The owner has a project.

## Main success scenario

1. The owner adds an application with a key and a display name.
2. The owner chooses what it depends on.
3. Status shows which dependency explains a problem.

## Extensions

- 1a. The key is already used in the project: refused.
- 2a. The choice would create a cycle: refused, naming the path.

## Postconditions

- The dependency graph is stored.
