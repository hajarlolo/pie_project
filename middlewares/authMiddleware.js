const jwt = require('jsonwebtoken');
const supabase = require('../utils/supabase');
const { omitPassword, throwIfError } = require('../utils/dbMapper');

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            const { data: user, error } = await supabase
                .from('users')
                .select('*')
                .eq('id', decoded.id)
                .single();

            if (error || !user) {
                return res.status(401).json({ message: 'User not found' });
            }

            req.user = omitPassword(user);
            next();
        } catch (error) {
            console.error(error);
            res.status(401).json({ message: 'Not authorized, token failed' });
        }
    } else {
        res.status(401).json({ message: 'Not authorized, no token' });
    }
};

const teacherOnly = (req, res, next) => {
    if (req.user && req.user.role === 'teacher') {
        next();
    } else {
        res.status(403).json({ message: 'Not authorized as a teacher' });
    }
};

const schoolOnly = (req, res, next) => {
    if (req.user && req.user.role === 'school') {
        next();
    } else {
        res.status(403).json({ message: 'Not authorized as a school admin' });
    }
};

module.exports = { protect, teacherOnly, schoolOnly };
