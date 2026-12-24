# Push this layout to drewstone/atlas

`drewstone/atlas` does not exist yet, and the GitHub token available to the site agent cannot create repositories (`403`, `repository_creation` is not allowed).

Once the empty repository exists:

```bash
cd data/atlas-repo
git init
git add .
git commit -m "Publish the Expert Vocabulary Atlas dataset"
git branch -M main
git remote add origin git@github.com:drewstone/atlas.git
git push -u origin main
```

Required before that push:

1. Create `drewstone/atlas` on GitHub. The creating account needs permission to create a repository under `drewstone`.
2. Grant the pushing credential write access to that repository.
3. Leave the repository empty, or allow a force-free first push of `main`.

After the push, confirm the `verify` workflow passes on `main`.
