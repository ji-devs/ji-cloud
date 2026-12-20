// SVG files are imported as their markup (see the svg plugin in rollup.common.js).
declare module "*.svg" {
    const markup: string;
    export default markup;
}
