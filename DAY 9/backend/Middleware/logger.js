const logger = (req, res, next) => {
    console.log("logger middleware exceuted!");

    console.log("Request Method:", req.method);
    console.log("Request URL:", req.originalUrl);
    next();
};

console.log("logger middleware loaded");

export default logger;