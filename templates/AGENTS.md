<!-- Git START -->
# Git Guideline

When doing commit, please follow the following guideline:
- Run `mise run precommit` to run pre-commit checks and fix any warnings, issues and errors.
- Group related changes together in a single commit.
- Write clear and concise one line commit messages.
- Use the present tense for commit messages.
- Follow the commit message format: `<type>(<scope>): <subject>`.

<!-- Git END -->

<!-- Development START -->
# Development Guideline

> IMPORTANT NOTE: Always follow the task flow and TDD process to implement the features.

When developing the project, please follow the following guideline:
- Create a worktree for each feature implementation.
- Plan the feature implementation in the Kanban tasks [folder](./tasks).
- Define and implement the test cases first.
- Implement the feature code in TDD manner.
- Refactor the code as needed after the feature is implemented (YAGNI).
- Update the [task files](./tasks) to track the progress of each feature.
- Update the [docs files](./docs) to reflect the changes in the code.
- Commit the code regularly by following the Git guideline.

<!-- Development END -->
