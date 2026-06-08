const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const supabase = require('../utils/supabase');
const { formatDoc, throwIfError } = require('../utils/dbMapper');

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d',
    });
};

const register = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Please add all required fields' });
        }

        const { data: userExists } = await supabase
            .from('users')
            .select('id')
            .eq('email', email.toLowerCase())
            .maybeSingle();

        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        let assignedSchoolId = null;
        if (role === 'school') {
            const { data: newSchool, error: schoolError } = await supabase
                .from('schools')
                .insert([{ name: `${name}'s School`, email: email.toLowerCase() }])
                .select()
                .single();

            throwIfError(schoolError, 'Failed to create school');
            assignedSchoolId = newSchool.id;
        }

        const { data: user, error } = await supabase
            .from('users')
            .insert([{
                name,
                email: email.toLowerCase(),
                password: hashedPassword,
                role: role || 'student',
                school_id: assignedSchoolId,
            }])
            
            .select()
            .single();

        console.log('SUPABASE DATA:', user);
        console.log('SUPABASE ERROR:', error);

        throwIfError(error, 'Failed to create user');

        if (user) {
            const formatted = formatDoc(user);
            res.status(201).json({
                _id: formatted._id,
                name: formatted.name,
                email: formatted.email,
                role: formatted.role,
                token: generateToken(formatted._id),
            });
        } else {
            res.status(400).json({ message: 'Invalid user data' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'Please provide email and password' });
        }

        const { data: user, error } = await supabase
            .from('users')
            .select('*')
            .eq('email', email.toLowerCase())
            .single();

        if (error || !user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        if (await bcrypt.compare(password, user.password)) {
            const formatted = formatDoc(user);
            res.json({
                _id: formatted._id,
                name: formatted.name,
                email: formatted.email,
                role: formatted.role,
                token: generateToken(formatted._id),
            });
        } else {
            res.status(401).json({ message: 'Invalid credentials' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

module.exports = {
    register,
    login,
};
