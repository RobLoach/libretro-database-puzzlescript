# libretro-database-puzzlescript

Generates [`PuzzleScript.dat`](https://github.com/libretro/libretro-database/blob/master/dat/PuzzleScript.dat) for [libretro-database](https://github.com/libretro/libretro-database) from the games bundled with [puzzlescript](https://github.com/philschatz/puzzlescript).

## Usage

Requires Node.js 22.2 or later.

```sh
git submodule update --init --remote --depth 1
npm install
npm run build
npm test
```

This writes `libretro-database/dat/PuzzleScript.dat`. Bump `version` in `package.json` before building, then open a pull request to libretro-database with the updated file.

## Extra games

Games that aren't in the puzzlescript repository are listed in [`extra-games.json`](extra-games.json), and are appended to the end of the dat file.

## License

[MIT](LICENSE)
